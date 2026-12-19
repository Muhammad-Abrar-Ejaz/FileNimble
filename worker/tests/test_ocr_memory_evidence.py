import copy
import json
import sys

import pytest

import verify_ocr_memory_evidence as evidence

CID = "a" * 64
BOOT = "b" * 32
CGROUP = "/system.slice/docker-" + CID + ".scope"


def owned_evidence(oom=True):
    metadata = {"boot_id": BOOT, "helper_sha256_lf": evidence.HELPER_SHA256}
    record = {
        "container_id": CID,
        "user": "10001:10001",
        "restart_policy": "no",
        "started_epoch": 100,
        "finished_epoch": 105,
        "wait_exit_code": 137,
        "original_state": {"Status": "exited", "Running": False, "ExitCode": 137, "OOMKilled": oom},
        "test_passed": oom,
        "failure_category": None if oom else "original_memory_assertion",
        "events": [{"action": "oom"}] if oom else [{"action": "die"}],
        "limits": {
            "Memory": evidence.MIB32,
            "MemorySwap": evidence.MIB32,
            "NetworkMode": "none",
            "ReadonlyRootfs": True,
            "CapDrop": ["ALL"],
            "SecurityOpt": ["no-new-privileges:true"],
            "NanoCpus": 1_000_000_000,
            "PidsLimit": 64,
            "OomKillDisable": False,
            "AutoRemove": False,
        },
    }
    journal = [
        {
            "_TRANSPORT": "kernel",
            "_BOOT_ID": BOOT,
            "__REALTIME_TIMESTAMP": "101000000",
            "MESSAGE": f"oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=docker-{CID}.scope,"
            f"mems_allowed=0,oom_memcg={CGROUP},task_memcg={CGROUP},task=python,pid=321,uid=10001",
        },
        {
            "_TRANSPORT": "kernel",
            "_BOOT_ID": BOOT,
            "__REALTIME_TIMESTAMP": "101001000",
            "MESSAGE": "Memory cgroup out of memory: Killed process 321 (python) "
            "total-vm:140000kB, anon-rss:20000kB, file-rss:500kB, UID:10001 pgtables:100kB",
        },
    ]
    return metadata, record, journal


@pytest.mark.parametrize("oom", [True, False])
def test_exact_kernel_kill_proves_enforcement_independently_of_docker_flag(oom):
    metadata, record, journal = owned_evidence(oom)
    original = copy.deepcopy(record)
    result = evidence.assess(metadata, record, journal)
    assert result["memory_enforced"] is True
    assert result["docker_reporting"] == ("consistent" if oom else "inconsistent")
    assert result["original_test_passed"] is oom
    assert result["kernel_proof"] == {"pid": 321, "cgroup": CGROUP}
    assert record == original


@pytest.mark.parametrize("oom", [True, False])
def test_exit_137_and_even_docker_oom_flag_cannot_replace_kernel_proof(oom):
    metadata, record, _ = owned_evidence(oom)
    assert evidence.assess(metadata, record, [])["memory_enforced"] is False


@pytest.mark.parametrize(
    "change",
    [
        "another_container",
        "short_id",
        "ancestor_oom",
        "nested_cgroup",
        "different_task_cgroup",
        "global_oom",
        "different_pid",
        "wrong_uid",
        "wrong_process",
        "no_killed_process_record",
        "wrong_boot",
        "stale",
        "userspace_message",
        "pid_only",
        "late_unrelated_kill",
    ],
)
def test_unrelated_or_incomplete_kernel_records_fail_closed(change):
    metadata, record, journal = owned_evidence(False)
    if change == "another_container":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace(CID, "c" * 64)
    elif change == "short_id":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace(CID, CID[:12])
    elif change == "ancestor_oom":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace(
            f"oom_memcg={CGROUP}", "oom_memcg=/system.slice"
        )
    elif change == "nested_cgroup":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace(CGROUP, CGROUP + "/child")
    elif change == "different_task_cgroup":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace(
            f"task_memcg={CGROUP}", "task_memcg=/other"
        )
    elif change == "global_oom":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace("CONSTRAINT_MEMCG", "CONSTRAINT_NONE")
    elif change == "different_pid":
        journal[1]["MESSAGE"] = journal[1]["MESSAGE"].replace("process 321", "process 322")
    elif change == "wrong_uid":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace("uid=10001", "uid=0")
    elif change == "wrong_process":
        journal[0]["MESSAGE"] = journal[0]["MESSAGE"].replace("task=python", "task=other")
    elif change == "no_killed_process_record":
        journal.pop()
    elif change == "wrong_boot":
        journal[1]["_BOOT_ID"] = "c" * 32
    elif change == "stale":
        journal[0]["__REALTIME_TIMESTAMP"] = "99000000"
    elif change == "userspace_message":
        journal[0]["_TRANSPORT"] = "stdout"
    elif change == "pid_only":
        journal.pop(0)
    elif change == "late_unrelated_kill":
        journal[1]["__REALTIME_TIMESTAMP"] = "103000000"
    assert evidence.assess(metadata, record, journal)["memory_enforced"] is False


@pytest.mark.parametrize(
    "key,value",
    [
        ("Memory", 64 * 1024**2),
        ("MemorySwap", 64 * 1024**2),
        ("NetworkMode", "bridge"),
        ("ReadonlyRootfs", False),
        ("CapDrop", []),
        ("SecurityOpt", ["seccomp=unconfined"]),
        ("NanoCpus", 2_000_000_000),
        ("PidsLimit", 128),
        ("OomKillDisable", True),
        ("AutoRemove", True),
    ],
)
def test_kernel_proof_never_waives_configuration_restrictions(key, value):
    metadata, record, journal = owned_evidence(False)
    record["limits"][key] = value
    result = evidence.assess(metadata, record, journal)
    assert result["memory_enforced"] is False and result["reason"] == "RESTRICTIONS_NOT_VERIFIED"


@pytest.mark.parametrize(
    "change",
    [
        "survived",
        "root_user",
        "restart",
        "false_pass",
        "source_drift",
        "missing_boot",
        "bad_window",
    ],
)
def test_genuine_failures_or_unbound_evidence_are_not_reporting_inconsistencies(change):
    metadata, record, journal = owned_evidence(False)
    if change == "survived":
        record["wait_exit_code"] = record["original_state"]["ExitCode"] = 0
    elif change == "root_user":
        record["user"] = "0:0"
    elif change == "restart":
        record["restart_policy"] = "always"
    elif change == "false_pass":
        record["test_passed"] = True
    elif change == "source_drift":
        metadata["helper_sha256_lf"] = "c" * 64
    elif change == "missing_boot":
        metadata.pop("boot_id")
    elif change == "bad_window":
        record["finished_epoch"] = float("nan")
    result = evidence.assess(metadata, record, journal)
    assert result["memory_enforced"] is False and result["docker_reporting"] == "unverified"


def test_missing_event_capture_is_unverified_not_silently_consistent():
    metadata, record, journal = owned_evidence()
    record["event_capture_error"] = "FixtureError"
    result = evidence.assess(metadata, record, journal)
    assert result["memory_enforced"] is True and result["docker_reporting"] == "unverified"


@pytest.mark.parametrize("oom,expected", [(True, 0), (False, 3)])
def test_cli_preserves_nonzero_reporting_gate_and_does_not_print_journal(
    tmp_path, monkeypatch, capsys, oom, expected
):
    metadata, record, journal = owned_evidence(oom)
    journal.append({"MESSAGE": "private-unrelated-host-detail"})
    diagnostic = tmp_path / "diagnostic.jsonl"
    kernel = tmp_path / "kernel.jsonl"
    diagnostic.write_text("\n".join(json.dumps(row) for row in [metadata, record]))
    kernel.write_text("\n".join(json.dumps(row) for row in journal))
    monkeypatch.setattr(
        sys, "argv", ["verify", "--diagnostic", str(diagnostic), "--kernel-journal", str(kernel)]
    )
    assert evidence.main() == expected
    output = capsys.readouterr().out
    assert "private-unrelated" not in output
    assert json.loads(output)["original_test_passed"] is oom


@pytest.mark.parametrize("content", ["[]", "not-json", '"unexpected"'])
def test_invalid_evidence_format_rejected(tmp_path, content):
    source = tmp_path / "evidence.jsonl"
    source.write_text(content)
    with pytest.raises(ValueError):
        evidence.read_json_lines(source)
