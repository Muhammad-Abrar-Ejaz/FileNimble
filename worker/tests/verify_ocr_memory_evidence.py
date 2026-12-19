"""Verify operator-collected kernel journal evidence; never override pytest results.

Inputs must come from the trusted qualification harness and journalctl -k -o json
on that Docker host. This is an offline evidence gate, not a production adapter.
Exit 0: both gates verified; 1: enforcement unverified; 2: invalid input;
3: enforcement verified but Docker reporting inconsistent or unverified.
"""

import argparse
import json
import math
import re
from pathlib import Path

HELPER_SHA256 = "6f4ea7493dcf03253bd90f49cb8930161407b5f12b1036d5d9f22cf7396841fe"
MIB32 = 32 * 1024**2


def exact_cgroup(path, identifier):
    return (
        isinstance(path, str)
        and path.startswith("/")
        and (
            path.endswith("/docker-" + identifier + ".scope")
            or path.endswith("/docker/" + identifier)
        )
    )


def configuration_valid(record):
    limits = record.get("limits", {})
    return (
        record.get("user") == "10001:10001"
        and limits.get("Memory") == limits.get("MemorySwap") == MIB32
        and limits.get("NetworkMode") == "none"
        and limits.get("ReadonlyRootfs") is True
        and limits.get("CapDrop") == ["ALL"]
        and limits.get("SecurityOpt")
        in (
            ["no-new-privileges:true"],
            ["no-new-privileges"],
        )
        and limits.get("NanoCpus") == 1_000_000_000
        and limits.get("PidsLimit") == 64
        and limits.get("OomKillDisable") is False
        and limits.get("AutoRemove") is False
        and record.get("restart_policy") in {"no", ""}
    )


def kernel_proof(record, journal, boot_id):
    identifier = record["container_id"]
    start, end = record["started_epoch"], record["finished_epoch"]
    contexts, kills = [], []
    for entry in journal:
        if entry.get("_TRANSPORT") != "kernel" or entry.get("_BOOT_ID") != boot_id:
            continue
        stamp = entry.get("__REALTIME_TIMESTAMP", "")
        if not isinstance(stamp, str) or not stamp.isdecimal() or len(stamp) > 20:
            continue
        timestamp = int(stamp) / 1_000_000
        if not start <= timestamp <= end:
            continue
        message = entry.get("MESSAGE", "")
        if not isinstance(message, str):
            continue
        if message.startswith("oom-kill:"):
            fields = dict(re.findall(r"([a-z_]+)=([^,\s]+)", message))
            path = fields.get("oom_memcg")
            if (
                fields.get("constraint") == "CONSTRAINT_MEMCG"
                and exact_cgroup(path, identifier)
                and fields.get("task_memcg") == path
                and fields.get("task") in {"python", "python3", "python3.12"}
                and fields.get("uid") == "10001"
                and fields.get("pid", "").isdecimal()
                and int(fields["pid"]) > 0
            ):
                contexts.append((int(fields["pid"]), timestamp, path))
        kill = re.search(
            r"^Memory cgroup out of memory: Killed process (\d+) "
            r"\((python(?:3(?:\.12)?)?)\).*\bUID:10001\b",
            message,
        )
        if kill:
            kills.append((int(kill[1]), timestamp))
    for pid, timestamp, path in contexts:
        if any(
            kill_pid == pid and 0 <= killed_at - timestamp <= 1 for kill_pid, killed_at in kills
        ):
            return {"pid": pid, "cgroup": path}
    return None


def assess(metadata, record, journal):
    result = {
        "container_id": record.get("container_id"),
        "memory_enforced": False,
        "docker_reporting": "unverified",
        "original_test_passed": record.get("test_passed"),
    }
    boot = metadata.get("boot_id")
    if (
        metadata.get("helper_sha256_lf") != HELPER_SHA256
        or not isinstance(boot, str)
        or not re.fullmatch(r"[a-f0-9]{32}", boot)
        or not isinstance(record.get("container_id"), str)
        or not re.fullmatch(r"[a-f0-9]{64}", record["container_id"])
    ):
        return {**result, "reason": "IDENTITY_NOT_VERIFIED"}
    start, end = record.get("started_epoch"), record.get("finished_epoch")
    if (
        type(start) not in {int, float}
        or type(end) not in {int, float}
        or not 0 < start < end < 1e11
        or not math.isfinite(start)
        or not math.isfinite(end)
        or not end - start <= 60
    ):
        return {**result, "reason": "INVALID_RUN_WINDOW"}
    if not configuration_valid(record):
        return {**result, "reason": "RESTRICTIONS_NOT_VERIFIED"}
    original = record.get("original_state", {})
    if (
        record.get("wait_exit_code") != 137
        or original.get("ExitCode") != 137
        or original.get("Running") is not False
        or original.get("Status") != "exited"
        or not isinstance(original.get("OOMKilled"), bool)
    ):
        return {**result, "reason": "EXPECTED_TERMINATION_NOT_VERIFIED"}
    if record.get("test_passed") is not original["OOMKilled"] or (
        not record["test_passed"] and record.get("failure_category") != "original_memory_assertion"
    ):
        return {**result, "reason": "ORIGINAL_ASSERTION_NOT_VERIFIED"}
    proof = kernel_proof(record, journal, boot)
    if proof is None:
        return {**result, "reason": "MATCHING_KERNEL_MEMCG_KILL_REQUIRED"}
    reporting = "unverified"
    if isinstance(record.get("events"), list) and not (
        record.get("event_capture_error") or record.get("events_truncated")
    ):
        reporting = (
            "consistent"
            if (
                original["OOMKilled"]
                and any(event.get("action") == "oom" for event in record["events"])
            )
            else "inconsistent"
        )
    return {**result, "memory_enforced": True, "docker_reporting": reporting, "kernel_proof": proof}


def read_json_lines(filename):
    with Path(filename).open("rb") as source:
        content = source.read(16 * 1024**2 + 1)
    if len(content) > 16 * 1024**2:
        raise ValueError("Evidence exceeds limit")
    rows = []
    for line in content.splitlines():
        if not line.strip():
            continue
        if len(line) > 256 * 1024:
            raise ValueError("Evidence row exceeds limit")
        row = json.loads(line)
        if not isinstance(row, dict):
            raise ValueError("Evidence requires objects")
        rows.append(row)
        if len(rows) > 50_000:
            raise ValueError("Too many evidence rows")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--diagnostic", required=True)
    parser.add_argument("--kernel-journal", required=True)
    args = parser.parse_args()
    try:
        diagnostic = read_json_lines(args.diagnostic)
        journal = read_json_lines(args.kernel_journal)
        if len(diagnostic) < 2 or not journal:
            raise ValueError("Incomplete evidence")
        results = [assess(diagnostic[0], record, journal) for record in diagnostic[1:]]
        for result in results:
            print(json.dumps(result))
        if not all(result["memory_enforced"] for result in results):
            return 1
        if not all(result["docker_reporting"] == "consistent" for result in results):
            return 3
        return 0
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        print(json.dumps({"evidence_error": type(error).__name__}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
