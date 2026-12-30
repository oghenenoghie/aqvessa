"""Compares version numbers from any registry."""

import re
from functools import cmp_to_key
from itertools import zip_longest

from .contract import Change


def numbers(version: str) -> list[int]:
    return [int(n) for n in re.findall(r"[0-9]+", version)]


def compare(a: str, b: str) -> int:
    """Below zero when a is older, above zero when it is newer. A missing part counts as zero."""
    for x, y in zip_longest(numbers(a), numbers(b), fillvalue=0):
        if x != y:
            return x - y
    return 0


by_version = cmp_to_key(compare)


def change_between(current: str, latest: str) -> Change | None:
    """How far the newest version is from the installed one, or None when there is nothing newer."""
    if compare(latest, current) <= 0:
        return None
    (a_major, a_minor, *_), (b_major, b_minor, *_) = [*numbers(current), 0, 0], [*numbers(latest), 0, 0]
    if a_major != b_major:
        return "major"
    # Below 1.0 a minor release may break things, as a major one does above it.
    if a_minor != b_minor:
        return "major" if a_major == 0 else "minor"
    return "patch"
