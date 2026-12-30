"""Clones a repository and runs the tools on it. Nothing from it is installed, built or run."""

import base64
import json
import os
import subprocess
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

from .contract import Check, CheckResult, Finding, UpdateResult
from .reports import code_from, packages_from, secrets_from
from .updates import find_updates

STOPPED = "The check stopped before it finished"
UNREADABLE = "The repository could not be read. Check its name and the scan key"


def run(*command: str, env: dict[str, str] | None = None, minutes: int = 5) -> int:
    """Runs a program with nothing inherited that it does not need. Its output is dropped, because the log is public."""
    own = {name: os.environ.get(name, "") for name in ("PATH", "HOME")}
    try:
        return subprocess.run(command, env=own | (env or {}), timeout=minutes * 60, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
    except (OSError, subprocess.TimeoutExpired):
        return -1


def attempt(check: Check, work: Callable[[], list[Finding] | str]) -> CheckResult:
    try:
        outcome = work()
    except Exception:  # Whatever went wrong, one check must not stop the rest, and its message must not reach the log.
        return CheckResult(check, problem=STOPPED)
    return CheckResult(check, problem=outcome) if isinstance(outcome, str) else CheckResult(check, outcome)


def _json(file: Path) -> Any:
    return json.loads(file.read_text("utf-8"))


def scan_code(root: Path, out: Path) -> list[CheckResult]:
    def packages() -> list[Finding] | str:
        file = out / "packages.json"
        code = run("osv-scanner", "scan", "source", "--recursive", "--all-packages", "--format", "json", "--output-file", str(file), str(root))
        # 0 is clean, 1 is vulnerabilities found and 128 is no package files.
        if code == 128:
            return "No lock file or list of packages was found"
        return packages_from(_json(file), str(root)) if code in (0, 1) else "The package scanner failed"

    def secrets() -> list[Finding] | str:
        file = out / "secrets.json"
        # --redact=100 keeps the secret out of the report as well as out of the output.
        code = run("gitleaks", "git", "--redact=100", "--no-banner", "--exit-code", "0", "--report-format", "json", "--report-path", str(file), str(root), minutes=10)
        return secrets_from(_json(file)) if code == 0 else "The secret scanner failed"

    def code() -> list[Finding] | str:
        file = out / "code.json"
        status = run("semgrep", "scan", "--config", "p/default", "--metrics", "off", "--severity", "ERROR", "--severity", "WARNING", "--exclude", "*test*", "--exclude", ".claude", "--json", "--output", str(file), "--quiet", str(root), minutes=15)
        return code_from(_json(file), str(root)) if status in (0, 1) else "The code scanner failed"

    return [attempt("packages", packages), attempt("secrets", secrets), attempt("code", code)]


def scan_updates(root: Path, out: Path) -> UpdateResult:
    file = out / "packages.json"
    try:
        return find_updates(root, _json(file) if file.exists() else None)
    except Exception:  # As in attempt().
        return UpdateResult(problem=STOPPED)


def clone_settings(token: str | None) -> dict[str, str]:
    """The key goes through the environment, so it is never on a command line. No global settings, hooks or large files are used."""
    env = {"GIT_TERMINAL_PROMPT": "0", "GIT_LFS_SKIP_SMUDGE": "1", "GIT_CONFIG_GLOBAL": "/dev/null"}
    if token:
        login = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        env |= {"GIT_CONFIG_COUNT": "1", "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader", "GIT_CONFIG_VALUE_0": f"Authorization: Basic {login}"}
    return env


def scan_repository(repo: str) -> tuple[list[CheckResult], UpdateResult]:
    with tempfile.TemporaryDirectory(prefix="scan-", ignore_cleanup_errors=True) as folder:
        out = Path(folder).resolve()
        root = out / "source"
        if run("git", "clone", "--quiet", f"https://github.com/{repo}.git", str(root), env=clone_settings(os.environ.get("SCAN_GITHUB_TOKEN")), minutes=10) != 0:
            return [CheckResult(check, problem=UNREADABLE) for check in ("packages", "secrets", "code")], UpdateResult(problem=UNREADABLE)
        return scan_code(root, out), scan_updates(root, out)
