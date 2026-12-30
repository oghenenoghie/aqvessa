import ssl
import unittest
from unittest.mock import patch
from urllib.error import URLError

from scanner import site, web
from scanner.site import SiteFacts, looks_like_env, looks_like_git_head, scan_site, site_from

GOOD = {"strict-transport-security": "max-age=1", "content-security-policy": "default-src 'self'; frame-ancestors 'none'", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "server": "Vercel"}


def found(headers, upgrades=True, days=60, exposed=()):
    return [f.fingerprint for f in site_from(SiteFacts(headers, upgrades, days, list(exposed)), "https://x.org")]


class Rules(unittest.TestCase):
    def test_passes_a_site_that_sends_every_header(self):
        self.assertEqual(found(GOOD), [])

    def test_reports_x_powered_by_and_a_server_version(self):
        self.assertEqual(found(GOOD | {"x-powered-by": "Next.js", "server": "nginx/1.18.0"}), ["reveals:x-powered-by", "reveals:server"])

    def test_reports_everything_missing(self):
        self.assertEqual(found({}, False, 5, ["/.env"]), ["exposed:/.env", "http", "certificate", "hsts", "csp", "framing", "nosniff", "referrer"])

    def test_does_not_guess(self):
        self.assertEqual(found(GOOD, None, None), [])

    def test_tells_a_real_file_from_a_page_that_answers_everything(self):
        self.assertTrue(looks_like_env("# x\nDATABASE_URL=postgres://a"))
        self.assertFalse(looks_like_env("<!doctype html><script>API_KEY=1</script>"))
        self.assertTrue(looks_like_git_head("ref: refs/heads/main\n"))
        self.assertFalse(looks_like_git_head("Not found"))


class Visit(unittest.TestCase):
    def visit(self, answers, days=60):
        def get(url, *, context=None, **_):
            answer = answers.get(url, web.Answer(404, url, {}, b""))
            if isinstance(answer, Exception):
                if context is None:
                    raise answer
                return web.Answer(200, url, GOOD, b"")
            return answer
        with patch.object(web, "get", get), patch.object(site, "certificate_days", lambda _: days):
            return scan_site("https://x.org/")

    page = {"https://x.org/": web.Answer(200, "https://x.org/", GOOD, b""), "http://x.org/": web.Answer(308, "http://x.org/", {"location": "https://x.org/"}, b"")}

    def test_a_sound_site_has_no_findings(self):
        self.assertEqual(self.visit(self.page), [])

    def test_finds_an_open_env_file(self):
        self.assertEqual([f.severity for f in self.visit(self.page | {"https://x.org/.env": web.Answer(200, "", {}, b"SECRET_KEY=1")})], ["critical"])

    def test_reports_an_expired_certificate_instead_of_no_answer(self):
        error = ssl.SSLCertVerificationError()
        error.verify_code = 10
        self.assertEqual([(f.fingerprint, f.severity) for f in self.visit(self.page | {"https://x.org/": URLError(error)}, days=-1)], [("certificate", "critical")])

    def test_does_not_accept_any_other_bad_certificate(self):
        error = ssl.SSLCertVerificationError()
        error.verify_code = 18
        self.assertEqual(self.visit({"https://x.org/": URLError(error)}), "The site did not answer")

    def test_explains_why_there_are_no_findings(self):
        self.assertEqual(self.visit({"https://x.org/": web.Answer(500, "https://x.org/", {}, b"")}), "The site answered with 500")
        self.assertEqual(self.visit({"https://x.org/": web.Answer(200, "https://vercel.com/login", {}, b"")}), "The site is hidden behind Vercel sign-in")

    def test_an_expired_certificate_has_minus_one_days(self):
        error = ssl.SSLCertVerificationError()
        error.reason, error.verify_code = "CERTIFICATE_VERIFY_FAILED", 10
        with patch.object(site.socket, "create_connection", side_effect=error):
            self.assertEqual(site.certificate_days("x.org"), -1)
        with patch.object(site.socket, "create_connection", side_effect=OSError()):
            self.assertIsNone(site.certificate_days("x.org"))
