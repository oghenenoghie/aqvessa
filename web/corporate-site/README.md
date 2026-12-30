# Aqvessa corporate website

The public website for AQVESSA LIMITED. Next.js (App Router), React, TypeScript and Tailwind CSS v4.

- **Layout:** taken from the Plutus marketing site (`oghenenoghie/plutus-technologies-landing-page`): utility bar, sticky header, eyebrow rules, card grids with bulleted lists, an engineering grid with mono tags, and a dark band for enquiries and the footer.
- **Content and brand:** Aqvessa's, from the design system in [`DESIGN.md`](../../DESIGN.md) and [`resources/brand`](../../resources/brand).

**Stage: under development.** Deployed from `main` by the Vercel project `aqvessa` (Root Directory `web/corporate-site`), the one project kept of the four that once built this folder.

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm test           # copy rules, content integrity, date formatting
npm run build      # every public page prerenders as static HTML
```

CI (`.github/workflows/corporate-site.yml` at the repository root) runs typecheck, tests and build on every pull request and every push to `main` that touches this folder.

## Pages

| Route | Content |
| --- | --- |
| `/` | Tagline and company record, key figures, the five business areas, each product with its stage, projects, engineering principles, enquiries |
| `/about` | Who we are, mission and vision, values, registration |
| `/business` | The five business areas, what each covers, and the technology direction |
| `/products` | Plutus and Intelligent CBT, each with its stage and status, and the five-stage ladder |
| `/projects` | 20 projects with a working deployment, in three groups: products, work for organisations (unnamed, unlinked) and demos |
| `/engineering` | Eight principles and the default stack |
| `/how-we-work` | Three engagement models, five delivery steps and how pricing works |
| `/contact` | Enquiry form, then the email, phone and WhatsApp numbers, and what to include |
| `/legal` | Legal notice: corporate information, intellectual property, general information |
| `/legal/privacy` | Privacy notice under the Nigeria Data Protection Act 2023 |
| `/legal/terms` | Terms of use |

Plus `sitemap.xml`, `robots.txt`, schema.org `Organization` data on the home page, icons, an Open Graph card and a 404 page.

## Product and project status

The website keeps product completion separate from testing and production-readiness:

| Product / project | Website status | Meaning |
| --- | --- | --- |
| Plutus Cloud | Stage 3 — Completed | Feature-complete for its defined release scope; deployed for testing, with access by request. |
| Plutus Desktop | Stage 3 — Completed | Feature-complete for its defined release scope; Windows, macOS and Linux installers are published. |
| Wagebook | Stage 3 — Completed | The Supabase codebase for Plutus; deployed for testing. |
| Intelligent CBT | Stage 2 — Under development | Remains in development and is not counted among the 20 working projects. |

The three completed Plutus records share the same stage as the Plutus product entry. Stage 4 requires evidence of testing against the specification; stage 5 requires evidence of support in live business operations. A successful deployment or a published installer alone does not imply either stage.

The projects page lists 20 projects with a working deployment or published installer, not 20 projects independently certified as complete. Organisation work remains unnamed and unlinked. The portfolio check date in `src/content/projects.ts` must only be advanced after the deployment status of every listed project has been rechecked.

## Facts still to supply

`src/content/company.ts` holds `COMPANY_DETAILS`. A value of `null` leaves out every block that depends on it, so no placeholder can render. Fill a value in and the block appears everywhere it is used: `rcNumber`, `registeredOffice` (company record, footer, privacy notice, JSON-LD), `foundedYear` and `sectorsServed` (home figures), `retention` (privacy notice), `kuwaitLineNote` (contact band). `PEOPLE` in the same file fills the "Who runs Aqvessa" section on `/about`. The LinkedIn address is `LINKEDIN_URL` in `src/lib/site.ts`. Durations for the delivery steps are in `src/content/how-we-work.ts`. Project problem, outcome and screenshot lines are optional fields in `src/content/projects.ts`.

## Enquiry form

The form on `/contact` is validated in the browser and again in the server action (`src/app/contact/actions.ts`, rules in `src/lib/enquiry.ts`). It has a honeypot field and an in-memory rate limit of five submissions per IP in 15 minutes. The limit is per server instance: add a Vercel Firewall rate-limit rule on `/contact` for a hard limit.

Delivery uses the Resend HTTP API (`src/lib/mailer.ts`). Set these in the Vercel project:

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Required in production. Without it the form tells the visitor to email instead. |
| `ENQUIRY_FROM` | Sender on a domain verified with Resend, for example `Aqvessa website <enquiries@aqvessa.org>` |
| `ENQUIRY_TO` | Optional. Defaults to `info@aqvessa.org` |

The privacy notice says the public pages set no cookies and run no analytics, that the staff area sets one sign-in cookie, and that downloads are counted per file and day. If either changes, update `/legal/privacy`.

## Monitoring dashboard

A private area at `/admin` for the owner: uptime, hosting, errors, customers, recurring revenue, usage and downloads.

**This repository is public.** Client names, addresses of client systems, customers and amounts live only in the database. Never commit them, not even in a test or a workflow.

| Screen | Where its figures come from |
| --- | --- |
| Overview, Software | Requests to each address you add, every 30 minutes, kept for 90 days |
| Hosting | Vercel, Railway, Neon and Sentry, read when the page opens and cached for five minutes |
| Security | A daily scan by `.github/workflows/security.yml`. See Security below |
| Customers | Entered by hand. No payment provider is connected |
| Invoices | Made here from the owner's invoice template. Payments are marked by hand |
| Downloads | Daily totals each product sends to `/api/monitor/usage`, downloads counted at `/download/<file>`, and GitHub release counts |

### Set up

1. Create an empty Postgres database (Neon, its own project) and set the first two variables below in the Vercel project, for Production.
2. Deploy, open `/admin/setup`, enter the setup key and choose an email and password. This also creates the tables.
3. Remove `MONITOR_SETUP_KEY` and redeploy, which closes `/admin/setup`. To choose a new password later, set it again.
4. Add the optional keys, redeploy, and choose projects under Software.

| Variable | Purpose |
| --- | --- |
| `MONITOR_DATABASE_URL` | Required. Pooled Postgres connection string |
| `MONITOR_SETUP_KEY` | Required once. A random value of 24 characters or more |
| `MONITOR_VERCEL_TOKEN`, `MONITOR_VERCEL_TEAM` | Deployments and the project list. The team is its ID |
| `MONITOR_RAILWAY_TOKENS` | Account tokens, one per Railway account, separated by commas |
| `MONITOR_NEON_KEY`, `MONITOR_NEON_ORG` | Database compute against the monthly allowance |
| `MONITOR_SENTRY_TOKEN`, `MONITOR_SENTRY_ORG`, `MONITOR_SENTRY_URL` | Unresolved errors. The address is the region's, for example `https://de.sentry.io` |
| `MONITOR_GITHUB_TOKEN` | Only for release counts in private repositories |
| `MONITOR_ISSUES_TOKEN`, `MONITOR_ISSUES_REPO` | Security issues. The repository is `owner/name` and must be private: a public one is refused. The token needs Issues (write) on that repository only |
| `MONITOR_ALERT_TO` | Where security mail goes. Defaults to `ENQUIRY_TO`. Sending also needs `RESEND_API_KEY` |
| `MONITOR_SUPABASE_TOKEN` | Supabase's own security advice. A project is matched to the software that has the same name |

The hosting keys can do more than read, so keep them in Vercel as sensitive variables and give each the narrowest scope and an expiry date. The dashboard only ever reads with them.

### Security

`/admin/security` lists what the daily scan finds. The workflow asks the dashboard what to scan, scans it, and sends the results back. Nothing from a scanned repository is installed, built or run. The scanner is written in Python and lives in [`security/`](../../security/README.md) at the top of the repository.

| Check | Tool | Reads |
| --- | --- | --- |
| Packages | osv-scanner | Lock files, against the OSV database of known vulnerabilities |
| Secrets | gitleaks | The whole git history. The secret itself is never stored or sent |
| Code | Semgrep | The latest code. Never ranked above medium and never alerted, because most hits are harmless |
| Live site | `security/scanner/site.py` | Security headers, headers that name the software such as `X-Powered-By`, the redirect to https, the certificate's expiry, and whether `.env` or `.git` can be read |

- `/admin/updates` lists every package with a newer version on npm, PyPI or pub.dev, for the packages a project asks for by name. Each new version is mailed once. Nothing is updated by itself.
- A system is scanned when it is active under Software and has an address, a repository as `owner/name`, or both. Add a separate entry for a backend that has its own repository.
- A finding closes when its check finishes and no longer finds it. A check that fails closes nothing, and shows under Coverage.
- New critical and high findings are mailed once, after the scan. A summary goes out with the first scan of each week. Up to 20 issues are opened a day, worst first, and each closes with its finding.
- **Never print a name, an address or a finding in the workflow.** Its logs are public.

To turn it on: run the statements in `src/lib/monitor/schema.ts` once on the database, before deploying. Add a fine-grained GitHub token with read-only access to Contents as the Actions secret `SCAN_GITHUB_TOKEN`. Then start the Security workflow by hand for the first scan.

### Invoices

`/admin/invoices` makes client invoices as PDF files. The layout, sizes and colours in `src/lib/monitor/invoice-pdf.tsx` follow the owner's Word template.

- Company details, the bank account, the VAT rate and the next number are set under Invoice settings. They live only in the database, because this repository is public.
- A draft can be changed or deleted. Issuing gives it the next number and freezes it, with the company and bank details of that day. A mistake is voided, never deleted, so no number goes missing.
- VAT is charged after the discount. The VAT column shows when there is VAT and no discount.
- The tables are in `src/lib/monitor/schema.ts`. A database set up before invoices existed needs those statements run once, before the code that uses them is deployed.

### Turning a download off

The Downloads screen has a switch for each installer in `src/content/installers.ts`. Off removes the button from the public pages, and refuses both `/download/<file>` and the file's direct address (`src/proxy.ts`). If the database does not answer, installers are refused until it does. Copies outside this website, such as GitHub releases and the files in this public repository, are not affected.

The three Plutus Desktop installers are offered on the Plutus website (`plutus-technologies-landing-page`), not here. Its buttons read `/api/downloads` and link to `/download/plutus-windows`, `plutus-mac` and `plutus-linux`, so the same switches control and count them. They start as off. Renaming those links breaks the Plutus buttons.

### Good to know

- Vercel's Hobby plan runs a schedule once a day at most, so `.github/workflows/monitor.yml` starts the checks. It proves itself with a token GitHub signs for each run (`src/lib/monitor/workflow-token.ts`), so there is no key to store. Renaming the repository, the branch or that file stops the checks until the code matches. GitHub can start them late, and switches schedules off after 60 days without activity in a public repository. The dashboard then shows "Not checked lately".
- A check can wake the database behind a page. Thirty minutes keeps that within Neon's free allowance; checking more often may not.
- There is no alert by email or phone, and no second sign-in step.

## Where things live

- `src/app/globals.css`: Aqvessa tokens, in light and dark (the theme follows the device setting), and one `type-*` utility per type style. Tailwind's default palette, radii, shadows and type scale are removed, so only tokens can be used. The dark band uses the dark-theme token values in both themes, so the reversed lockup sits on its own ground.
- `src/content/`: all copy and company facts. `content.test.ts` checks every string, and the text in every `.tsx` file, against the writing rules:
  - no exclamation marks, emoji or superlatives
  - British spelling
  - no "Aqvessa Technologies"
  - capital AQVESSA only in AQVESSA LIMITED
- `src/content/projects.ts`: the projects page. A project is listed only when its latest production deployment succeeded (or, for Plutus Desktop, installer builds are published), checked on `PROJECTS_CHECKED`. Each entry is written from its repository. Work for organisations is never named or linked; tests enforce that, and that every link is a public HTTPS address. Re-check deployments and update the date when adding or removing a project.
- `src/content/products.ts`: products and the five stages. Change a product's `stage` and `asOf` only after checking its repositories. A test fails if a product goes past stage 3. Plutus moved to stage 3 on 24 November 2026; Intelligent CBT is held at stage 2.
- `src/lib/site.ts`: site URL, contact details and navigation. Enquiries go to `info@aqvessa.org` and to two WhatsApp numbers. The Kuwait number is WhatsApp only. The Nigerian number (`calls: true`) also takes ordinary calls, so it alone gets a `tel:` link and a `telephone` entry in the structured data. Tests check that each number's display, links and country code agree, and that every `tel:` link comes from `telHref`, which refuses a number without `calls`.
- `src/components/sections/`: the home page sections. `contact.tsx` is reused on `/contact`.
- `next.config.ts`: security headers and a Content Security Policy without nonces, so pages stay static.

## Before launch

1. **Deployment Protection.** Check the `aqvessa` Vercel project under Settings, Deployment Protection. With Vercel Authentication on everything except custom domains, the project's `.vercel.app` address asks visitors to sign in to Vercel. Add a custom domain, or change the setting, before sharing the site.
2. **Domain.** Set `NEXT_PUBLIC_SITE_URL`, or rely on Vercel's production URL.
3. **Plutus link and status.** The Plutus links point to `www.plutusbiztech.com`, the domain attached to the Plutus site's Vercel project (its DNS reported as correctly configured on 2 November 2026). Re-check the status lines in `src/content/products.ts`.
4. **Logo masters.** Replace the trimmed PNGs with SVG masters when they exist.
5. **Legal review.** Have a qualified Nigerian lawyer review the legal page and confirm whether "Technologies", which appears in the logo, can be used as a trading name.
