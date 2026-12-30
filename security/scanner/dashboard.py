"""Talks to /api/monitor/scan on the website."""

import json
import os
from typing import Any

from . import web

HOSTS = ("www.aqvessa.org", "aqvessa.org")


class DashboardError(Exception):
    """Holds a status only, so it is safe to print."""


def _token() -> str:
    """GitHub signs a new one for each call: one lasts minutes, and a full scan takes longer."""
    answer = web.get(f"{os.environ['ACTIONS_ID_TOKEN_REQUEST_URL']}&audience=aqvessa-monitor", headers={"Authorization": f"Bearer {os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']}"}, limit=None, timeout=60)
    return str(answer.json()["value"])


def call(method: str, body: dict[str, Any] | None = None) -> Any:
    headers = {"Authorization": f"Bearer {_token()}", "Content-Type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    status = 0
    for host in HOSTS:
        # A redirect would carry the token to wherever it points, so each address is called directly.
        answer = web.get(f"https://{host}/api/monitor/scan", method=method, headers=headers, data=data, follow=False, limit=None, timeout=320)
        if 200 <= answer.status < 300:
            return answer.json()
        status = answer.status
    raise DashboardError(f"The dashboard answered with {status}")
