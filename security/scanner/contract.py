"""The shape of a report. The dashboard reads it with web/corporate-site/src/lib/monitor/findings.ts; a test keeps the names equal."""

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

CHECKS = ("packages", "secrets", "code", "site", "database")
SEVERITIES = ("critical", "high", "medium", "low")
CHANGES = ("major", "minor", "patch")

Check = Literal["packages", "secrets", "code", "site", "database"]
Severity = Literal["critical", "high", "medium", "low"]
Change = Literal["major", "minor", "patch"]


@dataclass(frozen=True)
class Finding:
    # Stays the same between scans for as long as the problem is the same one. Dismissals and alerts hang on it.
    fingerprint: str
    severity: Severity
    title: str
    detail: str
    location: str
    fix: str


@dataclass(frozen=True)
class CheckResult:
    """A check that failed carries a problem and no findings, so nothing is marked fixed on the strength of it."""

    check: Check
    findings: list[Finding] = field(default_factory=list)
    problem: str | None = None


@dataclass(frozen=True)
class PackageUpdate:
    location: str
    ecosystem: str
    name: str
    current: str
    latest: str
    change: Change


@dataclass(frozen=True)
class UpdateResult:
    updates: list[PackageUpdate] = field(default_factory=list)
    problem: str | None = None


def report(software_id: str, results: list[CheckResult], updates: UpdateResult | None) -> dict[str, Any]:
    return {"softwareId": software_id, "results": [asdict(r) for r in results], "updates": asdict(updates) if updates else None}


def worst(severities: list[Severity]) -> Severity:
    return next((s for s in SEVERITIES if s in severities), "low")
