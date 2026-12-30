import contextlib
import io
import unittest
from unittest.mock import patch

from scanner import __main__ as cli
from scanner import dashboard, repository, web
from scanner.contract import CheckResult

SECRET = "client-name-that-must-not-be-printed"


def printed(work):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        code = work()
    return code, out.getvalue()


class PublicLog(unittest.TestCase):
    def test_prints_counts_only_and_carries_on_after_a_failure(self):
        sent = []
        targets = [{"id": "1", "repo": SECRET, "url": None}, {"id": "2", "repo": "a/b", "url": None}, {"id": "3", "repo": None, "url": None}]

        def call(method, body=None):
            sent.append((method, body and body["softwareId"]))
            return {"targets": targets}

        def scan(repo):
            if repo == SECRET:
                raise RuntimeError(SECRET)
            return [CheckResult("packages", problem=SECRET)], None

        with patch.object(dashboard, "call", call), patch.object(cli, "scan_repository", scan):
            code, log = printed(lambda: cli.main([]))
        self.assertEqual((code, log), (1, "Scanned 1 of 2 systems. 1 checks could not finish.\n"))
        self.assertEqual(sent, [("GET", None), ("POST", "2"), ("PUT", None)])

    def test_an_unexpected_error_leaves_no_traceback(self):
        with patch.object(dashboard, "call", side_effect=RuntimeError(SECRET)):
            self.assertEqual(printed(lambda: cli.main([])), (1, "The scan stopped before it finished\n"))

    def test_a_check_that_breaks_becomes_a_problem(self):
        self.assertEqual(repository.attempt("code", lambda: 1 / 0), CheckResult("code", problem=repository.STOPPED))


class Keys(unittest.TestCase):
    def test_a_tool_does_not_receive_the_scan_key(self):
        with patch.dict("os.environ", {"SCAN_GITHUB_TOKEN": "k"}):
            self.assertEqual(repository.run("sh", "-c", 'test -z "$SCAN_GITHUB_TOKEN"'), 0)

    def test_the_dashboard_token_is_never_sent_after_a_redirect(self):
        asked = []

        def get(url, **options):
            asked.append((url, options.get("follow")))
            return web.Answer(308, url, {"location": "https://elsewhere.example/"}, b"")

        with patch.object(web, "get", get), patch.object(dashboard, "_token", lambda: "t"), self.assertRaises(dashboard.DashboardError):
            dashboard.call("GET")
        self.assertEqual(asked, [(f"https://{h}/api/monitor/scan", False) for h in dashboard.HOSTS])
