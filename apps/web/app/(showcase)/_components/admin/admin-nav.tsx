"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Eye, Lock, LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useSession } from "@/components/site/providers";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/activities", label: "Activities" },
  { href: "/admin/words", label: "Word lists" },
  { href: "/admin/results", label: "Results" },
  { href: "/admin/system", label: "System health" },
  { href: "/admin/security", label: "Security" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/settings", label: "Site settings" },
];

export function AdminNav({ demo, email }: { demo: boolean; email?: string }) {
  const path = usePathname();
  const router = useRouter();
  const { refresh } = useSession();
  return (
    <>
      {demo && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[22px] bg-butter px-5 py-3.5 text-butter-ink">
          <Eye className="size-5" />
          <span><b className="font-semibold">Demo mode.</b> You&apos;re looking at sample data. Saving, publishing and deleting are turned off.</span>
          <Link href="/developers#admin" className="ml-auto font-medium underline underline-offset-4">Why is admin a demo?</Link>
        </div>
      )}
      <nav aria-label="Admin" className="flex flex-wrap items-center gap-1 border-b border-line">
        <span className="mr-3 inline-flex items-center gap-1.5 py-3 font-semibold text-primary"><Lock className="size-4" /> Admin</span>
        {TABS.map((t) => {
          const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("-mb-px border-b-3 px-3 py-3 whitespace-nowrap", active ? "border-primary font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink")}>
              {t.label}
            </Link>
          );
        })}
        <span className="ml-auto flex items-center gap-3 py-2 text-sm text-ink-soft">
          {email}
          <button type="button" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 hover:bg-sunken hover:text-ink" onClick={async () => { await api("/auth/logout", { method: "POST" }).catch(() => {}); await refresh(); router.push("/"); }}>
            <LogOut className="size-4" /> {demo ? "Leave demo" : "Sign out"}
          </button>
        </span>
      </nav>
    </>
  );
}
