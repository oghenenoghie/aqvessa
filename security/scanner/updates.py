"""Finds packages with a newer version."""

import json
import os
import re
import tomllib
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from fnmatch import fnmatch
from pathlib import Path
from typing import Any
from urllib.parse import quote

from . import web
from .contract import PackageUpdate, UpdateResult
from .versions import change_between, compare

MANIFESTS = ("package.json", "pyproject.toml", "requirements*.txt", "pubspec.yaml")
SKIPPED = {"node_modules", ".git", ".claude"}
REQUIREMENT = re.compile(r"\s*([A-Za-z][\w.-]*)(?:\s*\[[^\]]*\])?\s*([<>=!~][^;#\s]*)?", re.A)


@dataclass(frozen=True)
class Installed:
    location: str
    ecosystem: str
    name: str
    current: str


def _plain(name: str) -> str:
    return re.sub(r"[-_.]+", "-", name.lower())


def _floor(wanted: str) -> str | None:
    """The lowest version a range allows. Used only where no lock file says what is installed."""
    found = re.match(r"[\^~>=\s]*(\d+(?:\.\d+)*)", wanted, re.A)
    return found[1] if found else None


def _requirements(lines: list[Any]) -> Iterator[tuple[str, str, str]]:
    for line in lines:
        if isinstance(line, str) and (m := REQUIREMENT.match(line)):
            yield "PyPI", m[1], m[2] or ""


def _asked_for(path: str, text: str) -> Iterator[tuple[str, str, str]]:
    """The ecosystem, name and range of each package a project asks for by name."""
    file = path.rsplit("/", 1)[-1]
    if file == "package.json":
        body = json.loads(text)
        for name, wanted in {**(body.get("devDependencies") or {}), **(body.get("dependencies") or {})}.items():
            if re.match(r"[\^~>=\d]", str(wanted), re.A):
                yield "npm", name, str(wanted)
    elif file == "pyproject.toml":
        body = tomllib.loads(text)
        project = body.get("project") or {}
        for group in [project.get("dependencies") or [], *(project.get("optional-dependencies") or {}).values(), *(body.get("dependency-groups") or {}).values()]:
            yield from _requirements(group)
    elif file.endswith(".txt"):
        yield from _requirements([line for line in text.splitlines() if re.match(r"[A-Za-z]", line)])
    elif file == "pubspec.yaml":
        for block in re.finditer(r"^(?:dev_)?dependencies:\n((?:[ \t]+.*\n?|\n|#.*\n)*)", text, re.M):
            for m in re.finditer(r"^ {2}([a-z]\w*): *[\"']?(\^?\d[^\"'\s]*)", block[1], re.M | re.A):
                yield "Pub", m[1], m[2]


def installed_from(manifests: list[tuple[str, str]], report: dict[str, Any] | None, root: str) -> list[Installed]:
    """
    The packages each project asks for, with the version its lock file holds. What those packages bring along is left out:
    it moves when they are updated, and known holes in it are already reported by the packages check.
    """
    locked: dict[tuple[str, str, str], str] = {}
    for result in (report or {}).get("results") or []:
        lock = str((result.get("source") or {}).get("path", "")).replace(f"{root}/", "", 1)
        folder = lock.rpartition("/")[0]
        for entry in result.get("packages") or []:
            p = entry["package"]
            key = (folder, p.get("ecosystem", ""), _plain(p["name"]))
            # A lock file can hold several copies. The newest is nearly always the project's own.
            if key not in locked or compare(p["version"], locked[key]) > 0:
                locked[key] = p["version"]

    def version(path: str, ecosystem: str, name: str) -> str | None:
        """A workspace keeps one lock file at the top, so parent folders are tried as well."""
        parts = path.split("/")[:-1]
        folders = ("/".join(parts[:n]) for n in range(len(parts), -1, -1))
        return next((locked[key] for f in folders if locked.get(key := (f, ecosystem, _plain(name)))), None)

    found = []
    for path, text in manifests:
        try:
            for ecosystem, name, wanted in _asked_for(path, text):
                if current := version(path, ecosystem, name) or _floor(wanted):
                    found.append(Installed(path, ecosystem, name, current))
        except (ValueError, AttributeError, TypeError):
            continue  # Not a project file that its own package manager could read either.
    return found


def read_manifests(root: Path) -> list[tuple[str, str]]:
    found = []
    # Links are not followed, so a repository cannot point the scanner at a file outside it.
    for folder, folders, files in os.walk(root):
        folders[:] = [f for f in folders if f not in SKIPPED]
        for name in files:
            file = Path(folder, name)
            if any(fnmatch(name, m) for m in MANIFESTS) and not file.is_symlink():
                found.append((file.relative_to(root).as_posix(), file.read_text("utf-8", "replace")))
    return found


REGISTRIES: dict[str, tuple[Callable[[str], str], Callable[[Any], Any]]] = {
    "npm": (lambda name: f"https://registry.npmjs.org/{name.replace('/', '%2f')}/latest", lambda b: b["version"]),
    "PyPI": (lambda name: f"https://pypi.org/pypi/{quote(name, safe='')}/json", lambda b: b["info"]["version"]),
    "Pub": (lambda name: f"https://pub.dev/api/packages/{quote(name, safe='')}", lambda b: b["latest"]["version"]),
}
# Asked once for each package in a run, however many systems use it.
_newest: dict[tuple[str, str], str | None] = {}


def _latest(key: tuple[str, str]) -> str | None:
    """None when the registry has no answer."""
    address, read = REGISTRIES[key[0]]
    try:
        answer = web.get(address(key[1]), limit=None)
        return str(read(answer.json())) if answer.status == 200 else None
    except (*web.FAILURES, KeyError, TypeError):
        return None


def find_updates(root: Path, report: dict[str, Any] | None) -> UpdateResult:
    """`report` is the packages check's own. Without one, because there was no lock file, the version ranges are used."""
    items = installed_from(read_manifests(root), report, str(root))
    wanted = list({(i.ecosystem, i.name) for i in items} - _newest.keys())
    with ThreadPoolExecutor(10) as pool:
        _newest.update(zip(wanted, pool.map(_latest, wanted), strict=True))
    updates, unanswered = [], 0
    for i in items:
        latest = _newest[i.ecosystem, i.name]
        unanswered += latest is None
        if latest and (change := change_between(i.current, latest)):
            updates.append(PackageUpdate(i.location, i.ecosystem, i.name, i.current, latest, change))
    # A few private or renamed packages are normal. Many without an answer means that a registry is down.
    if unanswered > len(items) / 2:
        return UpdateResult(problem="The package registries did not answer")
    return UpdateResult(updates)
