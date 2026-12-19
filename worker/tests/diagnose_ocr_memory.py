"""Observe the unchanged OCR memory assertion in the trusted Docker harness.

Diagnostic only: later states never override the original assertion. No credentials,
container environments, raw logs or arbitrary event attributes are printed.
"""

import argparse
import hashlib
import json
import time
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import docker

import test_ocr_sandbox as sandbox

STATE_FIELDS = (
    "Status",
    "Running",
    "Dead",
    "OOMKilled",
    "ExitCode",
    "Pid",
    "StartedAt",
    "FinishedAt",
)
LIMIT_FIELDS = (
    "Memory",
    "MemorySwap",
    "NanoCpus",
    "PidsLimit",
    "ReadonlyRootfs",
    "NetworkMode",
    "CapDrop",
    "SecurityOpt",
    "OomKillDisable",
    "AutoRemove",
)


def host_boot_id():
    try:
        return Path("/proc/sys/kernel/random/boot_id").read_text().strip().replace("-", "")
    except OSError:
        return None


def state(attrs):
    return {key: attrs.get("State", {}).get(key) for key in STATE_FIELDS}


class ObservedContainer:
    def __init__(self, container, engine, record, keep_failure):
        self.container = container
        self.engine = engine
        self.record = record
        self.keep_failure = keep_failure

    def __getattr__(self, name):
        return getattr(self.container, name)

    def wait(self, **kwargs):
        result = self.container.wait(**kwargs)
        self.record["wait_exit_code"] = result["StatusCode"]
        return result

    def logs(self):
        output = self.container.logs()
        self.record["log_bytes"] = len(output)
        return output

    def reload(self):
        self.container.reload()
        self.record["original_state"] = state(self.container.attrs)

    def remove(self, **kwargs):
        # restricted() has already evaluated its return tuple. Do not update attrs,
        # retry the workload, or replace its OOM flag while observing raw API state.
        original = self.record.get("original_state", {})
        failed = not (self.record.get("wait_exit_code", 0) != 0 and original.get("OOMKilled"))
        started = time.monotonic()
        previous = 0
        latest = {}
        try:
            self.record["raw_samples"] = []
            for delay in (0, 0.1, 0.5, 1, 2):
                time.sleep(delay - previous)
                previous = delay
                attrs = self.engine.api.inspect_container(self.container.id)
                latest = state(attrs)
                self.record["raw_samples"].append(
                    {"after_original_seconds": round(time.monotonic() - started, 4), **latest}
                )
            if self.keep_failure and failed and latest.get("Running") is False:
                self.record["retained_container"] = self.container.id
                return
        finally:
            # Leave at most one stopped failed container, only by explicit operator option.
            if "retained_container" not in self.record:
                self.container.remove(**kwargs)


def run_once(engine, keep_failure=False):
    record = {"started_epoch": time.time(), "test_passed": False}
    observed = None

    def create(*args, **kwargs):
        nonlocal observed
        container = engine.containers.create(*args, **kwargs)
        record["container_id"] = container.id
        record["image_id"] = container.attrs.get("Image")
        record["user"] = container.attrs.get("Config", {}).get("User")
        host = container.attrs.get("HostConfig", {})
        record["limits"] = {key: host.get(key) for key in LIMIT_FIELDS}
        record["restart_policy"] = host.get("RestartPolicy", {}).get("Name")
        observed = ObservedContainer(container, engine, record, keep_failure)
        return observed

    # The harness owns the client until event capture has finished; restricted()
    # still runs its normal start/wait/logs/reload/return/finally sequence.
    wrapper = SimpleNamespace(containers=SimpleNamespace(create=create), close=lambda: None)
    try:
        with patch.object(sandbox.docker, "from_env", return_value=wrapper):
            sandbox.test_ocr_image_memory_enforced()
        record["test_passed"] = True
    except AssertionError:
        record["failure_category"] = "original_memory_assertion"
    except Exception as error:
        record["failure_category"] = type(error).__name__
    record["finished_epoch"] = time.time()
    if observed:
        try:
            record["events"] = []
            # Scope historical events to this exact container, not other services.
            with closing(
                engine.events(
                    since=int(record["started_epoch"]) - 1,
                    until=int(time.time()) + 1,
                    filters={"container": record["container_id"], "type": "container"},
                    decode=True,
                )
            ) as events:
                for event in events:
                    if len(record["events"]) >= 64:
                        record["events_truncated"] = True
                        break
                    attributes = event.get("Actor", {}).get("Attributes", {})
                    record["events"].append(
                        {
                            "action": event.get("Action", event.get("status")),
                            "time_nano": event.get("timeNano"),
                            "exit_code": attributes.get("exitCode"),
                            "signal": attributes.get("signal"),
                        }
                    )
        except Exception as error:
            record["event_capture_error"] = type(error).__name__
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs", type=int, default=20)
    parser.add_argument("--keep-failure", action="store_true")
    args = parser.parse_args()
    if not 1 <= args.runs <= 50:
        parser.error("--runs must be between 1 and 50")
    engine = None
    try:
        engine = docker.from_env(timeout=10)
        version, info = engine.version(), engine.info()
        print(
            json.dumps(
                {
                    "docker_sdk": docker.__version__,
                    "boot_id": host_boot_id(),
                    "client_api_version": getattr(engine.api, "_version", None),
                    "helper_sha256_lf": hashlib.sha256(
                        Path(sandbox.__file__).read_bytes().replace(b"\r\n", b"\n")
                    ).hexdigest(),
                    "daemon": {
                        key: version.get(key) for key in ("Version", "ApiVersion", "Os", "Arch")
                    },
                    "components": [
                        {"name": item.get("Name"), "version": item.get("Version")}
                        for item in version.get("Components", [])
                    ],
                    "host": {
                        key: info.get(key)
                        for key in (
                            "KernelVersion",
                            "Architecture",
                            "MemTotal",
                            "CgroupDriver",
                            "CgroupVersion",
                            "LoggingDriver",
                            "Driver",
                            "SecurityOptions",
                        )
                    },
                }
            ),
            flush=True,
        )
        for attempt in range(1, args.runs + 1):
            record = run_once(engine, args.keep_failure)
            print(json.dumps({"attempt": attempt, **record}), flush=True)
            if not record["test_passed"]:
                return 1
            if record.get("event_capture_error") or record.get("events_truncated"):
                return 2
        return 0
    except Exception as error:
        print(json.dumps({"diagnostic_error": type(error).__name__}), flush=True)
        return 2
    finally:
        if engine:
            engine.close()


if __name__ == "__main__":
    raise SystemExit(main())
