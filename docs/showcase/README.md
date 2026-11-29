# Showcase features

This folder and two code folders hold the parts of Phoneme Studio that go beyond the public game site:

| Folder | What's in it |
| --- | --- |
| `apps/web/app/(showcase)/` | For Developers page, Admin Login, the admin dashboard (8 pages), Teacher sign-in, teacher demo, their components (`_components`) and browser tests (`_e2e`) |
| `apps/api/app/showcase/` | Sign-in routes (Google, dev, demo), admin API, teacher API, teacher demo API, demo sample data (`seed_demo.py`) and their tests |
| `docs/showcase/` | These docs, interview notes, admin screenshots, and the decision records for sessions and the read-only demo |

All three are listed in the root `.gitignore`, so they stay off GitHub until you've reviewed them. The in-Claude preview builder (`apps/web/artifact/`) is ignored too, because it needs the showcase pages.

## How the switch works

- **Website:** `next.config.ts` checks whether `app/(showcase)` exists and sets `NEXT_PUBLIC_SHOWCASE`. `lib/showcase.ts` reads it. With the folder present, the navbar shows **For Developers**, the footer shows **Admin Login**, and search, sitemap and robots include the showcase pages. Without it, none of these appear and the session check is skipped.
- **API:** `app/features.py` checks whether `app.showcase` can be imported. With it, `main.py` registers the extra routes and `seed.py` also creates the demo sample data. Without it, there are no `/auth`, `/admin`, `/me` or `/demo` routes at all.
- **Tests:** pytest collects `app/showcase/tests` and Playwright collects `app/(showcase)/_e2e` only when they exist. The main tests pass either way.

## Publishing the showcase later

1. Review the files in the three folders.
2. In the root `.gitignore`, delete the block between the dashed lines.
3. Commit and push. Vercel and Render redeploy, the API seeds the demo data on start-up, and the links appear. No code changes or settings are needed.

## What the features are

- **For Developers page** (`/developers`): purpose, what's new beyond the uni project, stack, architecture, saving without accounts, the daily challenge, security, observability, testing, the "Runs at $0" design, and the teacher and admin demos with a link to every admin page. Your details come from `apps/web/lib/site.ts`.
- **Admin Login** (`/admin-login`): explains that admin isn't switched on because this isn't an organisation's website, lists what the admin system does, and opens the read-only demo.
- **Admin dashboard** (`/admin/...`): overview, activities (publish, feature, version history with restore), word lists (CSV import, teacher suggestion review queue), results with CSV export, system health, security, audit log, site settings.
- **Teacher sign-in** (`/teacher-sign-in`) and **teacher demo** (`/teacher-demo`): what teacher accounts do, with a sample account's games and class results.

## Accounts and roles

Sign-in is built and tested but off on the public site (`AUTH_ENABLED=false`): `/auth/google` returns 404 and the sign-in pages open demos instead.

| Role | How you get it | Can |
| --- | --- | --- |
| visitor | default | Play, build games locally, share, use save codes |
| teacher | any verified Google account (when sign-in is on) | Plus: sync games, see results for games they shared, suggest library words |
| admin | Google account listed in `ADMIN_EMAILS` | Plus: everything in `/admin` |
| demo | "View admin demo" button | Read every admin page with sample data; every write returns 403 |

## Account security

| Threat | Control | Where |
| --- | --- | --- |
| Someone opens admin pages | `/admin` redirects without a session; the admin layout checks the role on the server; **every admin API route checks the role again** | `web/middleware.ts`, `(showcase)/(pages)/admin/layout.tsx`, `api/app/security/deps.py` |
| Stolen database leaks sessions | Only SHA-256 hashes of session tokens are stored | `api/app/security/sessions.py` |
| Session theft by script | `httpOnly`, `SameSite=Lax` cookie plus the CSP | `web/middleware.ts` |
| Unwanted accounts on a public site | `AUTH_ENABLED=false`: Google sign-in returns 404, dev sign-in is refused in production, only the read-only demo can be started | `showcase/routers/auth.py` |
| Password guessing | Google sign-in only (no passwords stored); per-IP rate limit; lockout after 8 failures in 15 minutes with an alert | `showcase/routers/auth.py` |
| Privilege escalation | Admin = email in `ADMIN_EMAILS`, re-checked at each sign-in; demo role refused on every write | `auth.py`, `deps.py` |
| Demo sees real data | Demo sessions only query rows with `is_demo = true` | `showcase/routers/admin.py`, `test_demo_never_sees_real_data` |
| Teacher reads another teacher's data | Every teacher query filters by `owner_id`; a wrong owner gets 404, not 403 | `showcase/routers/teacher.py` |
| CSV formula injection | Leading `= + - @` stripped from exported names | `showcase/routers/admin.py` |
| Admin changes without a trail | Audit log records who, what, when, before and after, and the request ID | `services/audit.py` |

## Running the real admin locally

With `ENV=development` and `DEV_LOGIN_ENABLED=true`, open `http://localhost:8000/docs` and call `POST /auth/dev-login` with `{"email": "admin@example.com", "role": "admin"}`, or let the Playwright tests do it. Dev sign-in is always refused when `ENV=production`.

## Turning real sign-in on (for a school or company)

1. Create a Google OAuth client ID (Web application) at console.cloud.google.com, with your site as an authorised JavaScript origin.
2. On the API, set `AUTH_ENABLED=true`, `GOOGLE_CLIENT_ID` and `ADMIN_EMAILS`.
3. Add a Google sign-in button to the Admin Login and Teacher sign-in pages that posts the credential to `/api/auth/google`, and allow `https://accounts.google.com` in the CSP in `middleware.ts`.
