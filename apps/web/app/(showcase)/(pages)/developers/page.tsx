import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, GraduationCap, Lock } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { SITE } from "@/lib/site";
import { OnThisPage } from "@/app/(showcase)/_components/on-this-page";

export const metadata: Metadata = {
  title: "Developers guide",
  description:
    "This page helps you understand how this website - Phoneme Studio is built and why it was rebuilt: architecture, tech stack, security, observability, testing, and the admin dashboard and teacher accounts demos.",
  authors: [{ name: SITE.author }],
};

const CONTENTS = [
  ["what", "What this is"],
  ["rebuild", "From uni project to rebuild"],
  ["stack", "Tech stack"],
  ["architecture", "Architecture"],
  ["saving", "Saving without accounts"],
  ["daily", "The daily challenge"],
  ["security", "Security"],
  ["observability", "Observability"],
  ["testing", "Testing and CI"],
  ["teacher", "Teacher accounts demo"],
  ["admin", "Admin dashboard demo"],
  ["free", "Runs at $0"],
  ["run", "Try it yourself"],
  ["about", "About me"],
] as const;

const V1_HIGHLIGHTS: [string, string][] = [
  ["Full CRUD for word lists", "Teachers manage word lists and words through a REST API, with every request validated by Zod."],
  ["Correct HCE phoneme storage", "Each phoneme is its own database row with a position, so multi-character symbols like /tʃ/ and /æɪ/ are never split."],
  ["Wordle and word search builders", "Phoneme keyboard, difficulty controls, configurable grids and standalone HTML export that works offline."],
  ["Operations dashboard", "Page visits, dwell time, HTML generation success rates, alerts and a database-backed health check."],
  ["Docker", "A multi-stage build with baked-in seed data, a persistent volume and a non-root user."],
  ["Tested and audited", "Playwright end-to-end tests, JMeter load tests up to 1,000 users, and a Lighthouse audit scoring 100 for accessibility."],
];

const REBUILD_POINTS: [string, string][] = [
  ["A separate, typed backend", "A FastAPI service with its own validation, security, rate limits and test suite, instead of API routes inside the website."],
  ["A hosted database", "Postgres on Neon with versioned Alembic migrations, replacing a single SQLite file that can't handle concurrent writes."],
  ["Sharing without accounts", "Browser-first saving, save codes to move between devices, and share links that never change once sent, with QR codes."],
  ["New ways to play", "A shared daily challenge, printable worksheets and a classroom projector mode, alongside the offline export."],
  ["Security and privacy by design", "Server-side sessions, role checks, CSRF protection, a strict Content Security Policy, rate limits, hashed IP addresses and 90-day data retention."],
  ["Deeper observability", "Request IDs, structured JSON logs, p95 latency per endpoint, real-user Core Web Vitals and a full admin dashboard."],
  ["Tests in CI", "API, unit, end-to-end and accessibility tests now run automatically in GitHub Actions on every push, not by hand."],
  ["Live and free to run", "Deployed publicly on free hosting tiers (it isn't operated by a company or organisation), with limits that stop costs or storage growing."],
];

const STACK_V2: [string, string][] = [
  ["Frontend", "Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4"],
  ["Backend", "Python 3.12, FastAPI, Pydantic v2, Uvicorn"],
  ["Database", "PostgreSQL 16 (Neon), SQLAlchemy 2, Alembic migrations, psycopg 3"],
  ["Storage on the device", "Browser localStorage for games, stars and streaks"],
  ["Authentication", "Google sign-in, server-side sessions in HttpOnly cookies, role-based access (built; switched off on the public site)"],
  ["Security", "CSRF origin checks, nonce-based Content Security Policy, HSTS, per-route rate limits (in memory or Redis), sign-in lockout, hashed IP addresses"],
  ["Observability", "Request IDs, structlog JSON logs, metrics middleware, Core Web Vitals from real users, health checks, Vercel Web Analytics, Sentry (optional)"],
  ["Testing", "pytest + pytest-cov (API, against real Postgres), Vitest (unit), Playwright (end-to-end), axe (accessibility)"],
  ["Code quality", "Ruff (Python lint and format), ESLint, TypeScript type checks"],
  ["CI/CD", "GitHub Actions (lint, tests, build, migration check, end-to-end), CodeQL security scanning, Dependabot updates, automatic deploys"],
  ["Hosting", "Vercel (website and scheduled cleanup), Render (API in Docker), Neon (Postgres), all on free tiers"],
  ["Local development", "Docker and Docker Compose, Makefile, VS Code, Git and GitHub"],
];

const STACK_V1: [string, string][] = [
  ["Frontend", "Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS"],
  ["Backend", "Next.js API routes (REST), Zod validation"],
  ["Database", "SQLite, Prisma 6 ORM and migrations (9 models)"],
  ["Observability", "Page-visit and generation tracking, metrics API, operations dashboard, database-backed health check"],
  ["Testing", "Playwright (end-to-end), JMeter (load testing), Lighthouse (accessibility and performance)"],
  ["Deployment", "Docker multi-stage build, Docker Compose, persistent volume"],
];

const STACK_DIFF: [string, string, string][] = [
  ["Architecture", "One Next.js app with API routes", "Website + separate FastAPI service + hosted database"],
  ["Server language", "TypeScript", "Python"],
  ["Database", "SQLite file, Prisma", "Postgres on Neon, SQLAlchemy, Alembic"],
  ["Validation", "Zod", "Pydantic"],
  ["Saving and sharing", "Saved in the database; offline HTML export", "Browser-first saving, save codes, immutable share links and QR codes, offline export"],
  ["Accounts and security", "Input validation; no sign-in", "Sessions, roles, CSRF, CSP, rate limits, lockout, audit log"],
  ["Observability", "Usage dashboard, metrics API, health check", "Request IDs, JSON logs, p95 latency, Core Web Vitals, admin dashboard"],
  ["Testing", "Playwright, JMeter and Lighthouse, run by hand", "pytest, Vitest, Playwright and axe, run in CI on every push"],
  ["Hosting", "Docker container", "Vercel, Render and Neon, live and public"],
];

const REQUEST_STEPS: [string, string, string?][] = [
  ["Browser", "Sends POST /api/saves to the website's own address."],
  ["Next.js middleware (Vercel)", "Adds a CSP nonce and security headers, then forwards /api/* to FastAPI."],
  ["Request ID and metrics", "FastAPI middleware tags the request with an ID and starts a timer."],
  ["CSRF check", "Writes need the custom header and an allowed Origin.", "403 if either is missing"],
  ["Rate limit", "Per-route limit, for example 20 new save codes an hour.", "429 when the limit is hit"],
  ["Router, validation and role", "Pydantic checks the body; protected routes check the role.", "422 bad data, 401/403 wrong role"],
  ["Service and database", "The logic runs and SQLAlchemy writes to Postgres."],
  ["Response", "Sent with its request ID; the route, status and time are recorded."],
];

const SAVE_STEPS: [string, string][] = [
  ["Device A uploads its workspace", "POST /api/saves sends the games and progress stored in the browser."],
  ["The API stores it", "Postgres keeps the workspace and a hash of a new, private edit token."],
  ["Device A gets the code and the token", "The short code can be shared; the edit token never leaves Device A."],
  ["Device B types the code", "GET /api/saves/{code} looks up the save (limited to 15 tries per 15 minutes)."],
  ["Device B gets the workspace", "Device B can restore the save, but without the token it can't overwrite it."],
];

const ADMIN_PAGES: [string, string, string][] = [
  ["/admin", "Overview", "Plays this week, published games, pending word suggestions and recent changes."],
  ["/admin/activities", "Activities", "Create, edit, feature and publish the official games, with version history and restore."],
  ["/admin/words", "Word lists", "Manage the word library and review words suggested by teachers."],
  ["/admin/results", "Results", "Solve rates, time taken and the hardest words across the site."],
  ["/admin/system", "System health", "Request volume, error rate, p95 latency, slowest endpoints, recent errors and Core Web Vitals."],
  ["/admin/security", "Security", "Failed sign-ins, active lockouts, rate-limit hits and recent sign-in activity."],
  ["/admin/audit", "Audit log", "Every admin change with who, what and when; exportable to CSV."],
  ["/admin/settings", "Site settings", "Feature switches (daily challenge, classroom mode) and a maintenance banner."],
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-12">
      <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-5 space-y-4 text-lg leading-relaxed text-ink-soft [&_b]:font-semibold [&_b]:text-ink">{children}</div>
    </section>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="pt-4 text-xl font-semibold text-ink">{children}</h3>;
}

function Box({ title, detail, tone }: { title: string; detail: string; tone: string }) {
  return (
    <div className={`rounded-[22px] px-5 py-4 ${tone}`}>
      <p className="font-semibold">{title}</p>
      <p className="text-[15px] opacity-85">{detail}</p>
    </div>
  );
}

function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-1 text-sm text-ink-soft" aria-hidden>
      <span className="h-6 w-0.5 rounded bg-line-strong" />
      {label && <span>{label}</span>}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-[22px] bg-surface ring-1 ring-line">
      <table className="w-full text-left text-base">
        <thead className="bg-sunken text-ink">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-5 py-3 align-top font-semibold whitespace-nowrap text-ink">{cell}</th>
                ) : (
                  <td key={i} className="px-5 py-3 align-top">{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NumberedSteps({ steps }: { steps: [string, string, string?][] }) {
  return (
    <ol className="space-y-2">
      {steps.map(([title, detail, reject], i) => (
        <li key={title} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex gap-4 rounded-[22px] bg-surface p-4 ring-1 ring-line">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint font-semibold text-mint-ink">{i + 1}</span>
            <div>
              <p className="font-semibold text-ink">{title}</p>
              <p className="text-base">{detail}</p>
            </div>
          </div>
          {reject && (
            <p className="rounded-full bg-peach px-4 py-1.5 text-[15px] font-medium text-peach-ink sm:justify-self-start">
              {reject}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * Wraps a header button: it pops in when the page loads (one after another, using `delay`)
 * and lifts slightly on hover. Both are turned off for people who prefer reduced motion.
 * `delay` must be one of the literal Tailwind classes used in the header, so Tailwind can find it.
 */
function Pop({ delay, glow, children }: { delay: string; glow: string; children: ReactNode }) {
  return (
    <span
      className={`pop-in ${delay} ${glow} inline-flex rounded-full transition-[translate,scale,box-shadow] duration-200 hover:-translate-y-1 hover:scale-[1.04] hover:shadow-lg active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100`}
    >
      {children}
    </span>
  );
}

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export default function DevelopersPage() {
  const links: [string, string, string][] = [
    ["Portfolio", SITE.portfolio, SITE.portfolio.replace(/^https?:\/\//, "").replace(/\/$/, "")],
    ["GitHub", SITE.githubProfile, SITE.githubProfile.replace(/^https?:\/\//, "")],
    ["LinkedIn", SITE.linkedin, "linkedin.com/in/sudipta-biswas-durbar"],
    ["Email", SITE.email && `mailto:${SITE.email}`, SITE.email],
    ["Live site", SITE.siteUrl, SITE.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")],
  ];

  return (
    <div className="mx-auto max-w-[1100px]">
      <header className="pt-16 pb-10">
        <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance sm:text-6xl">Developers guide</h1>
        <p className="mt-5 max-w-2xl text-xl text-ink-soft">
          How Phoneme Studio is built, why it was rebuilt, and how each part works, from the browser to the database.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {SITE.repoUrl && (
            <Pop delay="[animation-delay:0ms]" glow="hover:shadow-primary/40">
              <a href={SITE.repoUrl} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary" rel="noopener">
                <GitHubMark className="size-5" /> GitHub <ArrowUpRight className="size-4" />
              </a>
            </Pop>
          )}
          {SITE.siteUrl && (
            <Pop delay="[animation-delay:80ms]" glow="hover:shadow-primary/25">
              <a href={SITE.siteUrl} className="inline-flex h-12 items-center gap-2 rounded-full bg-surface px-5 font-semibold text-ink ring-1 ring-line" rel="noopener">
                Open the live site <ArrowUpRight className="size-4" />
              </a>
            </Pop>
          )}
          <Pop delay="[animation-delay:160ms]" glow="hover:shadow-primary/25">
            <LinkButton href="/admin-login" size="lg"><Lock className="size-4" /> Admin demo</LinkButton>
          </Pop>
          <Pop delay="[animation-delay:240ms]" glow="hover:shadow-primary/25">
            <LinkButton href="/teacher-demo" size="lg"><GraduationCap className="size-4" /> Teacher demo</LinkButton>
          </Pop>
        </div>
      </header>

      <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
        <OnThisPage items={CONTENTS} />

        <div className="min-w-0 space-y-12">
          <Section id="what" title="What this is">
            <p>
              Phoneme Studio is a free web app for <b>speech pathology educators, teachers and students</b>. It turns Australian English words into sound puzzles,
              a phoneme Wordle and a phoneme word search, written in HCE symbols so students practise hearing the sounds inside words rather than reading the letters.
            </p>
            <p>
              Teachers build a game in about a minute, then share it as a link, a QR code, a printable worksheet or an offline file. Students play on any device
              with no account. Everyone also gets the same new word each day in the daily challenge.
            </p>
            <p>
              HCE is the transcription system for Australian English described by Harrington, Cox and Evans (1997). It uses one symbol per sound, covering all
              44 sounds of the language.
            </p>
          </Section>

          <Section id="rebuild" title="From uni project to rebuild">
            <p>Phoneme Studio started as my individual university project and became a ground-up rebuild once I had the skills to take it further.</p>
            <SubHeading>Version 1: the university project</SubHeading>
            <p>
              I built the first version across a series of assessed assignments. It
              was a full-stack Next.js app with a Prisma and SQLite database, built to meet each assessment&apos;s brief rather than to run as a public service.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {V1_HIGHLIGHTS.map(([t, d]) => (
                <div key={t} className="rounded-[22px] bg-surface p-5 ring-1 ring-line">
                  <p className="font-semibold text-ink">{t}</p>
                  <p className="mt-1 text-base">{d}</p>
                </div>
              ))}
            </div>
            <p>
              <b>What changed</b>
            </p>
            <p>
              After university I kept learning: separate backend services with FastAPI, hosted Postgres with migrations, authentication
              and web security, CI/CD pipelines, deeper monitoring and public cloud deployment. Version 1 worked well in a classroom, but it couldn&apos;t be shared
              publicly: SQLite can&apos;t handle many people writing at once, there was no way to share games safely without accounts, and its tests ran only by
              hand.
            </p>
            <SubHeading>Version 2: the rebuild</SubHeading>
            <p>Rather than patch the old code, I rebuilt Phoneme Studio from scratch as a production-style full-stack app:</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {REBUILD_POINTS.map(([t, d]) => (
                <div key={t} className="rounded-[22px] bg-surface p-5 ring-1 ring-line">
                  <p className="font-semibold text-ink">{t}</p>
                  <p className="mt-1 text-base">{d}</p>
                </div>
              ))}
            </div>
            <p>The result keeps the ideas that worked in version 1, including normalised phoneme storage and offline export, and adds what a real public service needs.</p>
          </Section>

          <Section id="stack" title="Tech stack">
            <p>Both versions are listed separately so it&apos;s clear what was used where.</p>
            <SubHeading>Version 2: the rebuild (current)</SubHeading>
            <Table head={["Area", "Technologies"]} rows={STACK_V2} />
            <SubHeading>Version 1: the university project</SubHeading>
            <Table head={["Area", "Technologies"]} rows={STACK_V1} />
            <SubHeading>What changed between versions</SubHeading>
            <Table head={["", "Version 1", "Version 2"]} rows={STACK_DIFF} />
          </Section>

          <Section id="architecture" title="Architecture">
            <p>
              The browser only ever talks to one address. Next.js serves the pages and forwards anything under <code className="rounded bg-sunken px-1.5">/api</code> to
              FastAPI, so cookies stay first-party and there&apos;s no cross-origin setup to get wrong.
            </p>

            <SubHeading>System overview</SubHeading>
            <div className="grid gap-4 md:grid-cols-[1fr_240px] md:items-center">
              <div className="rounded-[28px] bg-surface p-6 ring-1 ring-line" role="img" aria-label="Browser to Next.js to FastAPI to Postgres, with Redis and Sentry on the side">
                <Box title="Browser" detail="React UI · localStorage workspace · offline game files" tone="bg-sky text-sky-ink" />
                <Arrow label="HTTPS, one address" />
                <Box title="Next.js 15 on Vercel" detail="Pages, CSP nonce middleware, /api/* forwarded · daily cleanup job · analytics" tone="bg-mint text-mint-ink" />
                <Arrow label="/api/* requests" />
                <Box title="FastAPI on Render" detail="Routers → services → SQLAlchemy · sessions, roles, rate limits, metrics" tone="bg-peach text-peach-ink" />
                <Arrow label="SQL" />
                <div className="grid grid-cols-3 gap-2">
                  <Box title="Postgres" detail="Neon · 17 tables" tone="bg-butter text-butter-ink" />
                  <Box title="Redis" detail="Optional" tone="bg-lilac text-lilac-ink" />
                  <Box title="Sentry" detail="Optional" tone="bg-sunken text-ink" />
                </div>
              </div>
              <div className="rounded-[28px] bg-surface p-6 ring-1 ring-line">
                <p className="font-semibold text-ink">GitHub</p>
                <ul className="mt-2 space-y-1 text-base">
                  <li>CI: tests, lint, build</li>
                  <li>CodeQL security scan</li>
                  <li>Dependabot updates</li>
                  <li>Keep-awake ping for the API</li>
                </ul>
                <p className="mt-3 text-[15px]">Every push redeploys Vercel and Render.</p>
              </div>
            </div>
            <p>
              Inside the API, <b>routers</b> handle HTTP and validation with Pydantic, <b>services</b> hold the logic (daily word, results summaries, sound
              parsing), and <b>models</b> map to Postgres through SQLAlchemy with Alembic migrations. Server components fetch data directly from the API on the
              server; client components use a small typed fetch wrapper.
            </p>

            <SubHeading>The life of a request</SubHeading>
            <p>A write request, such as making a save code, passes these steps. Each check can stop a bad request early.</p>
            <NumberedSteps steps={REQUEST_STEPS} />
            <p>Only valid, allowed and reasonable requests reach the database, and every request, accepted or not, is logged with its ID.</p>

            <SubHeading>How a save code moves a workspace</SubHeading>
            <NumberedSteps steps={SAVE_STEPS} />

            <SubHeading>From push to production</SubHeading>
            <div className="rounded-[28px] bg-surface p-6 ring-1 ring-line" role="img" aria-label="A push to main starts GitHub Actions CI, CodeQL, and the Vercel and Render deployments">
              <Box title="git push to main" detail="Starts everything below at the same time" tone="bg-sunken text-ink" />
              <Arrow />
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-[22px] bg-mint p-4 text-mint-ink">
                  <p className="font-semibold">GitHub Actions CI</p>
                  <ul className="mt-2 space-y-1 text-[15px]">
                    <li><b>api job:</b> Ruff, pytest, migrations apply cleanly</li>
                    <li><b>web job:</b> ESLint, type checks, Vitest, build</li>
                    <li><b>e2e job:</b> Playwright + axe, only if both pass</li>
                  </ul>
                </div>
                <div className="grid gap-3">
                  <Box title="CodeQL" detail="Scans the code for security bugs" tone="bg-lilac text-lilac-ink" />
                  <Box title="Vercel" detail="Builds and deploys the website" tone="bg-sky text-sky-ink" />
                  <Box title="Render" detail="Builds the Docker image and redeploys the API" tone="bg-peach text-peach-ink" />
                </div>
              </div>
            </div>
            <p>CI and the deployments start from the same push and run side by side; a red CI run shows on GitHub and blocks nothing automatically.</p>
          </Section>

          <Section id="saving" title="Saving without accounts">
            <p>
              Most visitors never sign in, so the app is <b>local-first</b>: games, custom words, stars and streaks live in the browser&apos;s localStorage under a
              versioned key, and the screen updates instantly with no server round trip.
            </p>
            <p>
              To move to another device, a visitor makes a <b>save code</b>. The workspace is uploaded, and the device that made the code receives a private edit
              token. The server keeps only a hash of that token, so someone who knows the code can restore the save but can&apos;t overwrite it. Restoring is
              rate-limited to stop people guessing codes.
            </p>
            <p>
              <b>Share links</b> are separate, immutable snapshots. A teacher can keep editing a game without changing what students already have, and every link
              also works as a QR code.
            </p>
          </Section>

          <Section id="daily" title="The daily challenge">
            <p>The daily word has to be the same for everyone, change at midnight, and work on a serverless host with no scheduled jobs.</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>The number of days since 1 January 2026 picks a position in the word list after a <b>seeded shuffle</b>.</li>
              <li>When the list runs out, it reshuffles with a new seed, so no word repeats within a cycle and the order can&apos;t be guessed.</li>
              <li>The browser sends its local date, and the server accepts it if it&apos;s within a day of server time, so midnight works in every timezone.</li>
              <li>The answer stays hidden until the player finishes.</li>
            </ul>
          </Section>

          <Section id="security" title="Security">
            <ul className="list-disc space-y-2 pl-6">
              <li><b>Sessions, not JWTs in the browser.</b> A random token in an HttpOnly, SameSite cookie. Only its SHA-256 hash is stored, and sessions renew while in use, so any session can be revoked instantly.</li>
              <li><b>Roles checked on the server.</b> Visitor, teacher, admin and demo. The admin layout redirects on the server, and every API route checks the role again.</li>
              <li><b>CSRF protection.</b> Writes need a custom header and an allowed Origin, which a cross-site form can&apos;t send.</li>
              <li><b>Content Security Policy.</b> A fresh nonce on every request, no inline scripts, plus HSTS, frame and referrer headers.</li>
              <li><b>Rate limits and lockout.</b> Per-route limits (in memory, or Redis across several servers) and a 15-minute lockout after repeated failed sign-ins.</li>
              <li><b>Privacy.</b> IP addresses are hashed, players are anonymous, results are deleted after 90 days, and CSV exports are protected against formula injection.</li>
              <li><b>Audit log.</b> Every admin change is recorded with who made it and what changed.</li>
            </ul>
          </Section>

          <Section id="observability" title="Observability">
            <p>Every request can be traced from the browser to the database and back.</p>
            <ul className="list-disc space-y-2 pl-6">
              <li><b>Request IDs</b> appear in the response headers and in structured JSON logs, so an error report leads straight to the failing call.</li>
              <li><b>Metrics middleware</b> records the route, status and duration of every API call; errors are stored with their request ID.</li>
              <li><b>Real-user Core Web Vitals</b> are sent from visitors&apos; browsers, alongside Vercel Web Analytics.</li>
              <li>
                <b>Health checks:</b> <code className="rounded bg-sunken px-1.5">/health</code> (server up) and <code className="rounded bg-sunken px-1.5">/ready</code>{" "}
                (database reachable) support uptime monitoring.
              </li>
              <li><b>Sentry</b> error tracking switches on with one environment variable.</li>
            </ul>
            <p>
              All of this feeds the admin{" "}
              <Link href="/admin-login?next=/admin/system" className="font-medium text-ink underline decoration-primary underline-offset-4">System health</Link> page:
              traffic, error rate, p95 latency, the slowest endpoints and the latest errors.
            </p>
          </Section>

          <Section id="testing" title="Testing and CI">
            <p>Every push to main runs the full pipeline in GitHub Actions.</p>
            <ul className="list-disc space-y-2 pl-6">
              <li><b>API:</b> pytest against a real Postgres database, covering auth, roles, demo isolation, CSRF, rate limits, save codes, the daily word and data retention.</li>
              <li><b>Frontend:</b> Vitest unit tests for game logic such as Wordle scoring, the word search grid and sound parsing.</li>
              <li><b>End to end:</b> Playwright runs real user journeys in a browser: build a game, share it, play it, restore a save code, and browse the admin demo.</li>
              <li><b>Accessibility:</b> axe checks every public page in both themes, and every admin page in the demo.</li>
              <li><b>Database:</b> CI rebuilds an empty database from the Alembic migrations on every run, proving they apply cleanly.</li>
              <li><b>Quality and security:</b> Ruff, ESLint and TypeScript checks on every push, CodeQL security scanning, and Dependabot keeping dependencies current.</li>
            </ul>
          </Section>

          <Section id="teacher" title="Teacher accounts demo">
            <p>
              Teacher accounts let a teacher keep games in the cloud and see how a class did. They&apos;re fully built and tested, but{" "}
              <b>sign-in is switched off on this public site</b> because it isn&apos;t run by a school. One API setting turns it on for an organisation that adopts
              the app.
            </p>
            <ul className="list-disc space-y-2 pl-6">
              <li>Sign in with Google; no passwords are stored</li>
              <li>Games sync to the account and follow the teacher to any device</li>
              <li>Class results: plays, average score, time taken and the hardest words</li>
              <li>Students still never need an account; nicknames are optional</li>
            </ul>
            <p>Open the teacher demo to see a sample teacher account, read-only, with made-up data.</p>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/teacher-demo" variant="primary"><GraduationCap className="size-4" /> Open the teacher demo</LinkButton>
              <LinkButton href="/teacher-sign-in">See the sign-in page</LinkButton>
            </div>
          </Section>

          <Section id="admin" title="Admin dashboard demo">
            <div className="rounded-[22px] bg-butter p-5 text-butter-ink">
              <p className="font-semibold">Why admin isn&apos;t switched on here</p>
              <p className="mt-1 text-base">
                Phoneme Studio isn&apos;t an organisation&apos;s website, so there&apos;s no staff team to moderate content and live admin accounts would only add
                risk. The admin system is built, tested and ready to switch on; here it runs as a read-only demo with sample data.
              </p>
            </div>
            <p>
              The demo uses a real session with its own <b>demo role</b>. It reads only rows marked as demo data, and the API refuses every write with a 403, so
              nothing a visitor clicks can change the real site. Each page below opens in the demo:
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {ADMIN_PAGES.map(([href, title, desc]) => (
                <li key={href}>
                  <Link href={`/admin-login?next=${href}`} className="group block h-full rounded-[22px] bg-surface p-5 ring-1 ring-line transition hover:ring-primary">
                    <span className="flex items-center justify-between font-semibold text-ink">
                      {title} <ArrowUpRight className="size-4 text-ink-soft group-hover:text-primary" />
                    </span>
                    <span className="mt-1 block text-base">{desc}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="free" title="Runs at $0">
            <p>
              The whole site runs on free plans, and nothing in it can run up a bill. That was a design goal: a public site with no accounts can&apos;t safely
              offer anything that costs money per use.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Vercel", "Hosts the Next.js site, the daily cleanup job and analytics."],
                ["Render", "Runs the FastAPI service in a Docker container."],
                ["Neon", "Serverless Postgres for shares, save codes, plays and results."],
              ].map(([t, d]) => (
                <div key={t} className="rounded-[22px] bg-surface p-5 ring-1 ring-line">
                  <p className="font-semibold text-ink">{t}</p>
                  <p className="mt-1 text-base">{d}</p>
                </div>
              ))}
            </div>
            <ul className="list-disc space-y-2 pl-6">
              <li><b>No paid APIs.</b> There are no AI calls; new words get their sounds from the sound keyboard, and all 44 sounds are validated in code.</li>
              <li><b>Local-first.</b> Games live in the browser, so the database stores only what must be shared.</li>
              <li><b>Cheap reads.</b> The gallery and shared games are cached by Next.js, so most visits never reach the API.</li>
              <li><b>Bounded storage.</b> Play results are deleted after 90 days, and rate limits stop anyone filling the database.</li>
              <li>
                <b>Handling a sleeping server.</b> The free API sleeps when idle. The site shows a &quot;starting the server&quot; message instead of hanging, and a
                scheduled GitHub Action pings the API so it&apos;s usually awake.
              </li>
            </ul>
          </Section>

          <Section id="run" title="Try it yourself">
            <p>The repository has everything needed to run the full stack locally with Docker Compose:</p>
            <pre className="overflow-x-auto rounded-[22px] bg-sunken p-5 text-[15px] text-ink"><code>{`git clone ${SITE.repoUrl || "<repository URL>"}
cd phoneme-studio
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
docker compose up`}</code></pre>
            <p>
              Then open <code className="rounded bg-sunken px-1.5">http://localhost:3000</code>. The README covers environment variables, deploying the web app to
              Vercel, the API to Render and Postgres to Neon, and the architecture decision records behind each major choice.
            </p>
          </Section>

          <section id="about" className="scroll-mt-28 rounded-[28px] bg-mint p-8 text-mint-ink">
            <h2 className="text-3xl font-semibold tracking-tight">About me</h2>
            <div className="mt-4 max-w-3xl space-y-3 text-lg leading-relaxed">
              <p>
                Hi, I&apos;m <b>{SITE.author}</b>. I build full-stack and AI-powered
                applications with Python, FastAPI, TypeScript, Next.js and React, with hands-on experience in the parts users never see: security, testing,
                monitoring and keeping production costs as low as possible.
              </p>
              <p>I developed Phoneme Studio first as a university project and then as a complete rebuild.</p>
              <p>Let&apos;s have a chat.</p>
            </div>
            <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[120px_1fr]">
              {links
                .filter(([, href]) => href)
                .map(([label, href, text]) => (
                  <div key={label} className="contents">
                    <dt className="font-semibold">{label}</dt>
                    <dd>
                      <a href={href} className="inline-flex items-center gap-1 font-medium underline decoration-mint-ink/40 underline-offset-4 hover:decoration-mint-ink" rel="noopener">
                        {text} <ArrowUpRight className="size-4" />
                      </a>
                    </dd>
                  </div>
                ))}
            </dl>
          </section>

          {/* Extra room at the end so the last sections can also scroll to the top of the screen. */}
          <div aria-hidden className="hidden lg:block lg:h-[40vh]" />
        </div>
      </div>
    </div>
  );
}