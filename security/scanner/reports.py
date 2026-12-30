"""Turns each tool's report into findings. Pure, so it is tested without the tools."""

import re
from typing import Any

from .contract import Finding, Severity, worst
from .versions import by_version, compare

WORDS: dict[str, Severity] = {"CRITICAL": "critical", "HIGH": "high", "MODERATE": "medium", "MEDIUM": "medium", "LOW": "low"}
SAMPLE = re.compile(r"(^|/)(tests?|__tests__|fixtures?|mocks?|examples?|docs?)/|\.example$|\.md$|(mock|fixture|test)[^/]*$", re.I)


def plural(n: int, one: str, many: str | None = None) -> str:
    return f"{n} {one if n == 1 else many or one + 's'}"


def from_score(score: float) -> Severity:
    return "critical" if score >= 9 else "high" if score >= 7 else "medium" if score >= 4 else "low"


def _word(vulnerability: dict[str, Any]) -> str:
    return str((vulnerability.get("database_specific") or {}).get("severity")).upper()


def _score(group: dict[str, Any]) -> float:
    try:
        return float(group.get("max_severity") or 0)
    except ValueError:
        return 0


def _fixed_in(vulnerability: dict[str, Any], name: str, installed: str) -> str | None:
    """The lowest release that fixes one advisory for the installed version, or None when none is listed."""
    fixes = [
        event["fixed"]
        for affected in vulnerability.get("affected") or []
        if (affected.get("package") or {}).get("name", "").lower() == name.lower()
        for span in affected.get("ranges") or []
        if span.get("type") != "GIT"
        for event in span.get("events") or []
        if event.get("fixed") and compare(event["fixed"], installed) > 0
    ]
    return min(fixes, key=by_version, default=None)


def packages_from(report: dict[str, Any], root: str) -> list[Finding]:
    """One finding for each package in each lock file, however many advisories it has: one update fixes them all."""
    findings = []
    order = {"CRITICAL": 0, "HIGH": 1, "MODERATE": 2}
    for result in report.get("results") or []:
        path = str((result.get("source") or {}).get("path", "")).replace(f"{root}/", "", 1)
        for entry in result.get("packages") or []:
            package, vulnerabilities, groups = entry["package"], entry.get("vulnerabilities") or [], entry.get("groups") or []
            if not vulnerabilities:
                continue
            name, version = package["name"], package["version"]
            scores = [s for s in map(_score, groups) if s > 0]
            fixes = [fix for v in vulnerabilities if (fix := _fixed_in(v, name, version))]
            target = max(fixes, key=by_version) if len(fixes) == len(vulnerabilities) else None
            sample = sorted(vulnerabilities, key=lambda v: order.get(_word(v), 3))[:3]
            count = len(groups) or len(vulnerabilities)
            findings.append(Finding(
                fingerprint=f"{path}:{package.get('ecosystem')}:{name}:{version}",
                severity=worst([WORDS.get(_word(v), "low") for v in vulnerabilities] + [from_score(s) for s in scores]),
                title=f"{name} {version}: {plural(count, 'known vulnerability', 'known vulnerabilities')}",
                detail=" | ".join(v.get("summary") or v["id"] for v in sample),
                location=path,
                fix=f"Update {name} to {target} or later." if target else f"No release fixes every advisory yet. Check {name} for a replacement or a workaround.",
            ))
    return findings


def secrets_from(report: list[dict[str, Any]] | None) -> list[Finding]:
    """The secret itself is never read into a finding, not even in part."""
    findings = []
    for hit in report or []:
        rule, file, commit, line = hit["RuleID"], hit["File"], str(hit["Commit"]), hit["StartLine"]
        sample = bool(SAMPLE.search(file))
        # With --redact the match keeps the name beside the value, such as api_secret="REDACTED".
        telling = re.search(r"secret|passw|private", str(hit.get("Match") or ""), re.I)
        severity: Severity = "low" if sample else "critical" if rule != "generic-api-key" else "high" if telling else "medium"
        findings.append(Finding(
            fingerprint=f"{rule}:{file}:{commit}:{line}",
            severity=severity,
            title=f"Possible secret: {rule.replace('-', ' ')}",
            detail=f"Added in commit {commit[:8]} on {str(hit.get('Date'))[:10]}. Deleting the line does not remove it from the history.",
            location=f"{file}:{line}",
            fix="Confirm it is a sample value, then dismiss this." if sample else "Revoke the key where it was issued and create a new one. If it is a sample value, dismiss this.",
        ))
    return findings


def code_from(report: dict[str, Any], root: str) -> list[Finding]:
    """Static analysis guesses. In the first scan most hits were harmless, so none is ranked above medium and none raises an alert."""
    groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for hit in report.get("results") or []:
        groups.setdefault((hit["check_id"], hit["path"].replace(f"{root}/", "", 1)), []).append(hit)
    findings = []
    for (rule, path), hits in groups.items():
        extra = hits[0].get("extra") or {}
        lines = ", ".join(str(h["start"]["line"]) for h in hits[:8])
        findings.append(Finding(
            fingerprint=f"{rule}:{path}",
            severity="medium" if extra.get("severity") == "ERROR" else "low",
            title=rule.split(".")[-1].replace("-", " "),
            detail=str(extra.get("message") or ""),
            location=f"{path}:{lines}{' and more' if len(hits) > 8 else ''}",
            fix="Read the line. Fix it if a visitor can control the value, or dismiss this with the reason.",
        ))
    return findings
