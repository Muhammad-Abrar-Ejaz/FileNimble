import json
import sys
from types import SimpleNamespace

import pytest

import diagnose_ocr_memory as diagnostic


def fake_engine(initial_oom, later_oom):
    calls = []
    attrs = {
        "State": {"Status": "exited", "Running": False, "OOMKilled": initial_oom, "ExitCode": 137},
        "Image": "sha256:owned-image",
        "Config": {"User": "10001:10001", "Env": ["PRIVATE_KEY=never-print-this"]},
        "HostConfig": {"Memory": 32 * 1024**2, "MemorySwap": 32 * 1024**2},
    }

    class Container:
        id = "a" * 64

        def __init__(self):
            self.attrs = attrs

        def start(self):
            calls.append("start")

        def wait(self, **kwargs):
            assert kwargs == {"timeout": 15}
            calls.append("wait")
            return {"StatusCode": 137}

        def logs(self):
            calls.append("logs")
            return b"never-print-log-content"

        def reload(self):
            calls.append("reload")

        def remove(self, **kwargs):
            assert kwargs == {"force": True}
            calls.append("remove")

    def create(image, **kwargs):
        assert image == "filenimble-ocr:phase7"
        assert kwargs["mem_limit"] == kwargs["memswap_limit"] == "32m"
        assert kwargs["network_mode"] == "none" and kwargs["read_only"]
        assert kwargs["user"] == "10001:10001"
        assert kwargs["cap_drop"] == ["ALL"]
        assert kwargs["security_opt"] == ["no-new-privileges:true"]
        assert kwargs["pids_limit"] == 64 and kwargs["nano_cpus"] == 1_000_000_000
        return Container()

    def inspect(identifier):
        assert identifier == Container.id
        calls.append("raw_inspect")
        return {"State": {**attrs["State"], "OOMKilled": later_oom}}

    class Events:
        def __iter__(self):
            yield {"Action": "die", "Actor": {"Attributes": {"secret": "never-print-event"}}}

        def close(self):
            calls.append("events_closed")

    def events(**kwargs):
        assert kwargs["filters"] == {"container": Container.id, "type": "container"}
        return Events()

    engine = SimpleNamespace(
        containers=SimpleNamespace(create=create),
        api=SimpleNamespace(inspect_container=inspect),
        events=events,
    )
    return engine, calls


@pytest.mark.parametrize("later_oom", [False, True])
def test_later_observation_never_passes_original_failed_assertion(monkeypatch, later_oom):
    engine, calls = fake_engine(False, later_oom)
    monkeypatch.setattr(diagnostic.time, "sleep", lambda _: None)
    record = diagnostic.run_once(engine, keep_failure=True)
    assert record["test_passed"] is False
    assert record["failure_category"] == "original_memory_assertion"
    assert record["original_state"]["OOMKilled"] is False
    assert all(sample["OOMKilled"] is later_oom for sample in record["raw_samples"])
    assert record["retained_container"] == "a" * 64
    assert calls[:4] == ["start", "wait", "logs", "reload"]
    assert "remove" not in calls and "events_closed" in calls
    assert "never-print" not in json.dumps(record)


def test_passing_assertion_cleans_up_and_collects_events(monkeypatch):
    engine, calls = fake_engine(True, True)
    monkeypatch.setattr(diagnostic.time, "sleep", lambda _: None)
    record = diagnostic.run_once(engine, keep_failure=True)
    assert record["test_passed"] is True
    assert "retained_container" not in record
    assert "remove" in calls and "events_closed" in calls


def test_failed_assertion_cleans_up_without_retention_option(monkeypatch):
    engine, calls = fake_engine(False, True)
    monkeypatch.setattr(diagnostic.time, "sleep", lambda _: None)
    record = diagnostic.run_once(engine)
    assert record["test_passed"] is False
    assert "retained_container" not in record and "remove" in calls


def test_observation_failure_still_cleans_up_and_fails_closed(monkeypatch):
    engine, calls = fake_engine(False, False)
    monkeypatch.setattr(diagnostic.time, "sleep", lambda _: None)

    def broken_inspect(_identifier):
        raise RuntimeError("never-print-provider-details")

    engine.api.inspect_container = broken_inspect
    record = diagnostic.run_once(engine, keep_failure=True)
    assert record["test_passed"] is False
    assert record["failure_category"] == "RuntimeError"
    assert "retained_container" not in record and "remove" in calls
    assert "never-print" not in json.dumps(record)


def test_diagnostic_stops_on_first_failure_instead_of_retrying_to_pass(monkeypatch, capsys):
    calls = []
    engine = SimpleNamespace(
        api=SimpleNamespace(_version="fixture-api"),
        version=lambda: {},
        info=lambda: {},
        close=lambda: calls.append("close"),
    )
    monkeypatch.setattr(diagnostic.docker, "from_env", lambda **_: engine)
    monkeypatch.setattr(sys, "argv", ["diagnose_ocr_memory.py", "--runs", "20"])

    def fail(_engine, _keep):
        calls.append("attempt")
        return {"test_passed": False, "failure_category": "original_memory_assertion"}

    monkeypatch.setattr(diagnostic, "run_once", fail)
    assert diagnostic.main() == 1
    assert calls == ["attempt", "close"]
    records = [json.loads(line) for line in capsys.readouterr().out.splitlines()]
    assert len(records) == 2 and records[-1]["attempt"] == 1
