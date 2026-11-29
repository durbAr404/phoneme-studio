"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Eye, Info } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button, ErrorNote } from "@/components/ui";
import { Logo } from "@/components/site/logo";
import { useSession } from "@/components/site/providers";

/** Only same-site paths are allowed as a redirect target (no open redirects). */
export function safeNext(next: string | null, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

type Props = {
  icon: ReactNode;
  title: string;
  intro: string;
  why: string;
  includes: string[];
  action: ReactNode;
};

/** The layout shared by the Admin Login and Teacher sign-in pages: a note on what's going on, then the demo button. */
export function DemoGate({ icon, title, intro, why, includes, action }: Props) {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-20 max-w-[1240px] items-center px-5 md:px-8">
        <Logo />
        <Link href="/" className="ml-auto font-medium">Back to the site</Link>
      </header>
      <main className="grid place-items-center px-5 py-10">
        <div className="w-full max-w-xl rounded-[28px] bg-surface p-8 ring-1 ring-line sm:p-10">
          <span className="grid size-13 place-items-center rounded-2xl bg-mint text-mint-ink">{icon}</span>
          <h1 className="mt-5 text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-lg text-ink-soft">{intro}</p>

          <div className="mt-6 rounded-[22px] bg-butter p-5 text-butter-ink">
            <p className="flex items-center gap-2 font-semibold"><Info className="size-5" /> What&apos;s going on here</p>
            <p className="mt-2">{why}</p>
          </div>

          <h2 className="mt-7 font-semibold">What the real system includes</h2>
          <ul className="mt-3 space-y-2 text-ink-soft">
            {includes.map((i) => (
              <li key={i} className="flex gap-2.5"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />{i}</li>
            ))}
          </ul>

          <div className="mt-8">{action}</div>
          <p className="mt-5 text-center text-[15px] text-ink-soft">
            Curious how it&apos;s built?{" "}
            <Link href="/developers" className="font-medium text-ink underline decoration-primary underline-offset-4">Read the Developers guide page</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

/** Starts the read-only admin demo session, then goes to the page that was asked for. */
export function AdminDemoButton() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/auth/demo", { method: "POST" });
      await refresh();
      router.push(safeNext(params.get("next"), "/admin"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The demo couldn't start. Try again.");
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button variant="primary" size="lg" className="w-full" onClick={start} disabled={busy}>
        <Eye className="size-5" /> {busy ? "Opening the demo…" : "View admin demo"}
      </Button>
      <p className="text-center text-sm text-ink-soft">Read-only, with made-up sample data. Nothing you do can change the site.</p>
    </div>
  );
}
