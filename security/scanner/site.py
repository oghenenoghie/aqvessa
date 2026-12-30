"""Looks at a live site from outside, the way any visitor can."""

import math
import re
import socket
import ssl
import time
from dataclasses import dataclass, field
from urllib.error import URLError
from urllib.parse import urlsplit

from . import web
from .contract import Finding, Severity
from .reports import plural

ANSWER_LIMIT = 4096
EXPIRED = 10  # OpenSSL's code for a certificate that is past its last day.


@dataclass(frozen=True)
class SiteFacts:
    headers: dict[str, str]
    upgrades_http: bool | None  # Whether http:// sends visitors to https://. None when nothing answered.
    certificate_days: int | None
    exposed: list[str] = field(default_factory=list)


def site_from(facts: SiteFacts, location: str) -> list[Finding]:
    findings: list[Finding] = []
    headers, days = facts.headers, facts.certificate_days

    def add(fingerprint: str, severity: Severity, title: str, detail: str, fix: str) -> None:
        findings.append(Finding(fingerprint, severity, title, detail, location, fix))

    for path in facts.exposed:
        add(f"exposed:{path}", "critical", f"{path} can be read by anyone", "The file answered a request from outside.", "Block it at once, then replace every key it held.")
    if facts.upgrades_http is False:
        add("http", "high", "Plain http is not sent to https", "A visitor on http can be read or changed on the way.", "Redirect every http address to https.")
    if days is not None and days < 14:
        title = "The certificate has expired" if days < 0 else f"The certificate expires in {plural(days, 'day')}"
        add("certificate", "critical" if days < 3 else "high", title, "Browsers refuse a site whose certificate has expired.", "Renew it, or find out why automatic renewal stopped.")
    policy = headers.get("content-security-policy", "")
    if not headers.get("strict-transport-security"):
        add("hsts", "medium", "No Strict-Transport-Security header", "Browsers may try http first.", "Send Strict-Transport-Security: max-age=63072000.")
    if not policy:
        add("csp", "medium", "No Content-Security-Policy header", "Injected scripts are not limited.", "Send a policy that allows only the sources the site uses.")
    if not headers.get("x-frame-options") and "frame-ancestors" not in policy.lower():
        add("framing", "medium", "Other sites can put this one in a frame", "Visitors can be tricked into clicking hidden buttons.", "Send X-Frame-Options: DENY, or frame-ancestors in the policy.")
    if headers.get("x-content-type-options", "").lower() != "nosniff":
        add("nosniff", "low", "No X-Content-Type-Options header", "Browsers may guess a file's type.", "Send X-Content-Type-Options: nosniff.")
    if not headers.get("referrer-policy"):
        add("referrer", "low", "No Referrer-Policy header", "Full addresses may be passed to other sites.", "Send Referrer-Policy: strict-origin-when-cross-origin.")
    # The headers a visitor sees in the browser's developer tools that name the software behind the site.
    for name in ("x-powered-by", "x-aspnet-version", "x-aspnetmvc-version", "x-generator"):
        if headers.get(name):
            fix = 'Remove it. In Next.js set poweredByHeader: false. In Express call app.disable("x-powered-by"). In PHP set expose_php = Off.' if name == "x-powered-by" else f"Stop sending {name}."
            add(f"reveals:{name}", "low", f"{name} reveals the software: {headers[name][:60]}", "It tells an attacker which weaknesses to try.", fix)
    server = headers.get("server", "")
    if re.search(r"[0-9]", server):
        add("reveals:server", "low", f"server reveals a version: {server[:60]}", "It tells an attacker which weaknesses to try.", "Turn off the version in the web server's settings.")
    return findings


# A page that answers every address with 200 must not count as an exposed file, so the content has to match.
def looks_like_env(body: str) -> bool:
    return not re.search(r"<[a-z!]", body, re.I) and bool(re.search(r"^\s*(export\s+)?[A-Z][A-Z0-9_]{2,}\s*=", body, re.M))


def looks_like_git_head(body: str) -> bool:
    return bool(re.match(r"ref: refs/|[0-9a-f]{40}\s*$", body))


PRIVATE_FILES = (("/.env", looks_like_env), ("/.env.local", looks_like_env), ("/.git/HEAD", looks_like_git_head))


def _expired(error: BaseException) -> bool:
    # urllib wraps the error. An SSL error has a `reason` of its own, which is only a word.
    cause = error.reason if isinstance(error, URLError) else error
    return isinstance(cause, ssl.SSLCertVerificationError) and cause.verify_code == EXPIRED


def certificate_days(host: str) -> int | None:
    """Days until the certificate expires, -1 once it has, or None when it could not be read. No request is sent."""
    try:
        with socket.create_connection((host, 443), timeout=web.TIMEOUT) as raw, ssl.create_default_context().wrap_socket(raw, server_hostname=host) as secure:
            until = ssl.cert_time_to_seconds(str((secure.getpeercert() or {})["notAfter"]))
        return math.floor((until - time.time()) / 86_400)
    except (OSError, KeyError, ValueError) as error:
        return -1 if _expired(error) else None


def scan_site(address: str) -> list[Finding] | str:
    """The findings, or a sentence that says why there are none."""
    context = None
    try:
        page = web.get(address)
    except web.FAILURES as error:
        if not _expired(error):
            return "The site did not answer"
        # Only an expired certificate is let through, so that it is reported along with everything else. Nothing private is sent.
        context = ssl._create_unverified_context()
        try:
            page = web.get(address, context=context)
        except web.FAILURES:
            return "The site did not answer"
    parts = urlsplit(page.url)
    host = parts.hostname or ""
    if host == "vercel.com":
        return "The site is hidden behind Vercel sign-in"
    if not 200 <= page.status < 300:
        return f"The site answered with {page.status}"
    origin = f"{parts.scheme}://{parts.netloc}"
    try:
        plain = web.get(f"http://{host}/", follow=False)
        upgrades = 300 <= plain.status < 400 and plain.headers.get("location", "").startswith("https://")
    except web.FAILURES:
        upgrades = None
    exposed = []
    for path, matches in PRIVATE_FILES:
        try:
            file = web.get(origin + path, follow=False, limit=ANSWER_LIMIT, context=context)
        except web.FAILURES:
            continue
        if file.status == 200 and matches(file.text):
            exposed.append(path)
    return site_from(SiteFacts(page.headers, upgrades, certificate_days(host), exposed), origin)
