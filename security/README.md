# Security scanner

Scans every tracked system once a day and sends the results to the dashboard at `/admin/security`. Python 3.13, standard library only: a program that holds a key to private repositories should not depend on other people's packages.

Run from this folder:

```sh
python -m unittest                  # tests, with no network or tools needed
python -m scanner --self-test ..    # runs the real tools on this repository; needs osv-scanner, gitleaks and semgrep
```

`python -m scanner` alone does the full scan. It works only inside `.github/workflows/security.yml`, where GitHub signs the token that the dashboard accepts.

| File | What it does |
| --- | --- |
| `scanner/__main__.py` | The daily run and the self-test. Prints counts only, because the log is public |
| `scanner/repository.py` | Clones a repository and runs osv-scanner, gitleaks and Semgrep on it |
| `scanner/reports.py` | Turns each tool's report into findings |
| `scanner/site.py` | Checks a live site's headers, redirect, certificate and private files |
| `scanner/updates.py` | Compares packages with npm, PyPI and pub.dev |
| `scanner/contract.py` | The shape of a report. The dashboard reads it with `web/corporate-site/src/lib/monitor/findings.ts` |

Do not change how a `fingerprint` is built. Dismissals, alerts and issues are tied to it, so a new form reopens every finding.
