import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scanner import updates
from scanner.updates import find_updates, installed_from, read_manifests


def lock(path, ecosystem, *packages):
    return {"source": {"path": f"/r/{path}"}, "packages": [{"package": {"name": n, "version": v, "ecosystem": ecosystem}} for n, v in packages]}


def read(path, text, *results):
    return [f"{i.ecosystem} {i.name} {i.current}" for i in installed_from([(path, text)], {"results": list(results)}, "/r")]


class Installed(unittest.TestCase):
    def test_takes_the_locked_version_from_a_parent_folder(self):
        text = json.dumps({"dependencies": {"next": "^16.0.0", "mine": "workspace:*"}, "devDependencies": {"vite": "^8.0.0"}})
        locked = lock("pnpm-lock.yaml", "npm", ("next", "16.3.2"), ("next", "15.0.0"), ("unasked", "1.0.0"))
        self.assertEqual(read("apps/web/package.json", text, locked), ["npm vite 8.0.0", "npm next 16.3.2"])

    def test_reads_python_projects_and_treats_underscore_and_hyphen_alike(self):
        text = '[project]\nname = "x"\ndependencies = ["Django>=5.1,<6.0", "psycopg[binary]>=3.2", "python_dotenv"]\n[tool.ruff]\nselect = ["E", "F"]\n[project.optional-dependencies]\ndev = ["pytest>=8.3"]\n[dependency-groups]\nlint = ["ruff==0.9.1", {include-group = "dev"}]\n'
        self.assertEqual(read("backend/pyproject.toml", text, lock("backend/uv.lock", "PyPI", ("django", "5.2.17"), ("python-dotenv", "1.0.1"))),
                         ["PyPI Django 5.2.17", "PyPI psycopg 3.2", "PyPI python_dotenv 1.0.1", "PyPI pytest 8.3", "PyPI ruff 0.9.1"])

    def test_reads_requirements_and_flutter_files(self):
        self.assertEqual(read("requirements.txt", "# a\nDjango==5.2.6\nuvicorn[standard]>=0.30 ; x\n-r other.txt\n"), ["PyPI Django 5.2.6", "PyPI uvicorn 0.30"])
        self.assertEqual(read("m/pubspec.yaml", "name: a\ndependencies:\n  flutter:\n    sdk: flutter\n  http: ^1.2.0\ndev_dependencies:\n  lints: ^4.0.0\nflutter:\n  uses: 1.0\n"), ["Pub http 1.2.0", "Pub lints 4.0.0"])

    def test_skips_a_broken_file(self):
        self.assertEqual((read("package.json", "{"), read("pyproject.toml", "= ["), read("package.json", "[]")), ([], [], []))


class Find(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        updates._newest.clear()

    def test_ignores_installed_packages_and_links(self):
        (self.root / "node_modules/a").mkdir(parents=True)
        (self.root / "node_modules/a/package.json").write_text("{}")
        (self.root / "package.json").symlink_to("/etc/passwd")
        (self.root / "requirements-dev.txt").write_text("a==1.0")
        self.assertEqual(read_manifests(self.root), [("requirements-dev.txt", "a==1.0")])

    def test_lists_what_is_behind_and_notices_a_registry_that_is_down(self):
        (self.root / "requirements.txt").write_text("a==1.0\nb==2.0\n")
        with patch.object(updates, "_latest", lambda key: {"a": "1.1", "b": "2.0"}[key[1]]):
            self.assertEqual([(u.name, u.latest, u.change) for u in find_updates(self.root, None).updates], [("a", "1.1", "minor")])
        updates._newest.clear()
        with patch.object(updates, "_latest", lambda _: None):
            self.assertEqual(find_updates(self.root, None).problem, "The package registries did not answer")
