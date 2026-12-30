"""One small HTTP client for every request the scanner makes."""

import json
import ssl
from dataclasses import dataclass
from http.client import HTTPException
from typing import Any
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

TIMEOUT = 12
AGENT = "Aqvessa-Monitor/1.0 (+https://aqvessa.org)"
# ValueError covers an address that is not one. HTTPError never escapes: an answer is an answer, whatever its status.
FAILURES = (OSError, HTTPException, ValueError)


@dataclass(frozen=True)
class Answer:
    status: int
    url: str
    headers: dict[str, str]
    body: bytes

    @property
    def text(self) -> str:
        return self.body.decode("utf-8", "replace")

    def json(self) -> Any:
        return json.loads(self.body)


class _Stay(HTTPRedirectHandler):
    def redirect_request(self, *_: Any) -> None:
        return None


def get(url: str, *, method: str = "GET", headers: dict[str, str] | None = None, data: bytes | None = None,
        follow: bool = True, limit: int | None = 0, timeout: float = TIMEOUT, context: ssl.SSLContext | None = None) -> Answer:
    """Reads at most `limit` bytes of the body: none unless asked, all of it for None."""
    if not url.startswith(("http://", "https://")):
        raise ValueError("Only web addresses can be read")
    opener = build_opener(HTTPSHandler(context=context or ssl.create_default_context()), *([] if follow else [_Stay]))
    request = Request(url, method=method, data=data, headers={"User-Agent": AGENT, "Accept": "*/*", **(headers or {})})
    try:
        response = opener.open(request, timeout=timeout)
    except HTTPError as error:
        response = error
    with response:
        joined: dict[str, str] = {}
        for name, value in response.headers.items():
            name = name.lower()
            joined[name] = f"{joined[name]}, {value}" if name in joined else value
        return Answer(response.status or 0, response.geturl(), joined, response.read() if limit is None else response.read(limit) if limit else b"")
