"""
Run by .github/workflows/security.yml, from this folder: python -m scanner

The repository is public, and so are its workflow logs. Print counts only: never a name, an address, a path or a tool's own output.
That includes error messages, so nothing may escape main() as a traceback.
"""

import sys
import tempfile
from pathlib import Path
from typing import Any

from . import dashboard
from .contract import CheckResult, UpdateResult, report
from .repository import attempt, scan_code, scan_repository, scan_updates
from .site import scan_site


def scan_target(target: dict[str, Any]) -> tuple[list[CheckResult], UpdateResult | None]:
    results, updates = scan_repository(target["repo"]) if target.get("repo") else ([], None)
    if url := target.get("url"):
        results = [*results, attempt("site", lambda: scan_site(url))]
    return results, updates


def scan_everything() -> int:
    answer = dashboard.call("GET")
    if answer.get("note"):
        print(answer["note"])
        return 0
    targets = [t for t in answer["targets"] if t.get("repo") or t.get("url")]
    sent = incomplete = 0
    for target in targets:
        # One system that cannot be scanned or saved must not stop the ones after it.
        try:
            results, updates = scan_target(target)
            incomplete += sum(r.problem is not None for r in results)
            dashboard.call("POST", report(target["id"], results, updates))
            sent += 1
        except Exception:
            continue
    dashboard.call("PUT")
    print(f"Scanned {sent} of {len(targets)} systems. {incomplete} checks could not finish.")
    return int(sent < len(targets))


def self_test(root: Path) -> int:
    """On a pull request there is no dashboard access. This proves the tools and their report formats still work, on this repository and this website alone."""
    with tempfile.TemporaryDirectory(prefix="self-") as folder:
        out = Path(folder)
        results = [*scan_code(root, out), attempt("site", lambda: scan_site(f"https://{dashboard.HOSTS[0]}/"))]
        updates = scan_updates(root, out)
    for r in results:
        print(f"{r.check}: {r.problem or f'{len(r.findings)} findings'}")
    print(f"updates: {updates.problem or f'{len(updates.updates)} packages'}")
    return int(bool(updates.problem) or any(r.problem for r in results))


def main(arguments: list[str]) -> int:
    try:
        return self_test(Path(arguments[1]).resolve()) if arguments[:1] == ["--self-test"] else scan_everything()
    except dashboard.DashboardError as error:
        print(error)
    except Exception:
        print("The scan stopped before it finished")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
