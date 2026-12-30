import json
import re
import unittest
from pathlib import Path

from scanner import contract
from scanner.reports import code_from, packages_from, secrets_from
from scanner.versions import by_version, change_between


def advisory(id, severity, fixed=None):
    events = [{"introduced": "0"}, *([{"fixed": fixed}] if fixed else [])]
    return {"id": id, "summary": f"{id} summary", "database_specific": {"severity": severity}, "affected": [{"package": {"name": "left"}, "ranges": [{"type": "SEMVER", "events": events}]}]}


def report(*vulnerabilities):
    return {"results": [{"source": {"path": "/tmp/x/web/package-lock.json"}, "packages": [{"package": {"name": "left", "version": "1.9.0", "ecosystem": "npm"}, "vulnerabilities": list(vulnerabilities), "groups": [{"max_severity": ""} for _ in vulnerabilities]}]}]}


class Contract(unittest.TestCase):
    def test_matches_the_dashboard(self):
        text = (Path(__file__).parents[2] / "web/corporate-site/src/lib/monitor/findings.ts").read_text()
        for name in ("CHECKS", "SEVERITIES", "CHANGES"):
            listed = re.search(rf"{name} = \[(.*?)\]", text)[1]
            self.assertEqual(tuple(re.findall(r'"(\w+)"', listed)), getattr(contract, name))
        for kind, cls in {"Finding": contract.Finding, "CheckResult": contract.CheckResult, "PackageUpdate": contract.PackageUpdate, "UpdateResult": contract.UpdateResult}.items():
            fields = re.search(rf"type {kind} = \{{(.*?)\}}", text)[1]
            self.assertEqual(re.findall(r"(\w+):", fields), list(cls.__dataclass_fields__))


class Packages(unittest.TestCase):
    def test_orders_versions_as_numbers(self):
        self.assertEqual(sorted(["1.10.0", "1.9.0", "1.9.12"], key=by_version), ["1.9.0", "1.9.12", "1.10.0"])

    def test_joins_advisories_and_names_the_release_that_fixes_them_all(self):
        [f] = packages_from(report(advisory("A", "LOW", "1.9.5"), advisory("B", "CRITICAL", "1.10.0")), "/tmp/x")
        self.assertEqual((f.severity, f.location, f.fix), ("critical", "web/package-lock.json", "Update left to 1.10.0 or later."))
        self.assertEqual(f.fingerprint, "web/package-lock.json:npm:left:1.9.0")
        self.assertTrue(f.detail.startswith("B summary"))

    def test_does_not_promise_a_fix_when_one_advisory_has_none(self):
        self.assertTrue(packages_from(report(advisory("A", "HIGH", "2.0.0"), advisory("B", "LOW")), "/tmp/x")[0].fix.startswith("No release"))

    def test_uses_the_score_when_no_word_is_given(self):
        entry = {"package": {"name": "left", "version": "1"}, "vulnerabilities": [{"id": "A"}], "groups": [{"max_severity": "9.8"}]}
        self.assertEqual(packages_from({"results": [{"source": {"path": "x"}, "packages": [entry]}]}, "/")[0].severity, "critical")

    def test_measures_the_step(self):
        steps = [("1.2.3", "2.0.0"), ("1.2.3", "1.3.0"), ("1.2.3", "1.2.4"), ("0.2.3", "0.3.0"), ("1.2.3", "1.2.3"), ("2.0.0", "1.9.9"), ("6", "6.0.1")]
        self.assertEqual([change_between(*s) for s in steps], ["major", "minor", "patch", "major", None, None, "patch"])


class Secrets(unittest.TestCase):
    hit = {"RuleID": "stripe-access-token", "File": "src/pay.ts", "Commit": "abcdef1234567", "StartLine": 4, "Date": "2026-12-01T00:00:00Z", "Secret": "sk_live_never", "Match": "key=sk_live_never"}

    def ranks(self, *changes):
        return [f.severity for f in secrets_from([self.hit | c for c in changes])]

    def test_never_carries_the_secret(self):
        self.assertNotIn("never", json.dumps(contract.report("1", [contract.CheckResult("secrets", secrets_from([self.hit]))], None)))

    def test_ranks_a_named_key_above_a_guess_and_a_sample_below_both(self):
        self.assertEqual(self.ranks({}, {"RuleID": "generic-api-key"}, {"File": "tests/pay.ts"}, {"File": ".env.example"}), ["critical", "medium", "low", "low"])

    def test_ranks_a_value_named_as_a_secret_high(self):
        self.assertEqual(self.ranks({"RuleID": "generic-api-key", "Match": 'api_secret="REDACTED"'}), ["high"])

    def test_takes_an_empty_report(self):
        self.assertEqual((secrets_from([]), secrets_from(None)), ([], []))


class Code(unittest.TestCase):
    def test_never_ranks_a_guess_above_medium(self):
        hits = [{"check_id": "a.b.raw-query", "path": "/r/x.py", "start": {"line": n}, "extra": {"severity": "ERROR", "message": "m"}} for n in (1, 9)]
        [f] = code_from({"results": hits}, "/r")
        self.assertEqual((f.severity, f.location, f.title), ("medium", "x.py:1, 9", "raw query"))
