"use client";
import { useState } from "react";
import { ErrorNote, Input, Spinner, Tag } from "@/components/ui";
import { useAdmin, when } from "@showcase/admin/common";

type Entry = { id: number; when: string; actor: string; action: string; target: string; summary: string; before: unknown; after: unknown; request_id: string };

export default function AuditLog() {
  const [q, setQ] = useState("");
  const { data, error } = useAdmin<{ total: number; items: Entry[] }>(`/admin/audit?limit=100&q=${encodeURIComponent(q)}`);
  return (
    <div className="space-y-5 py-8">
      <div>
        <h1 className="text-3xl font-semibold">Audit log</h1>
        <p className="mt-1 text-ink-soft">Every admin change: who, what and when, with the values before and after.</p>
      </div>
      <div className="w-full sm:w-96"><label htmlFor="aq" className="sr-only">Search the audit log</label><Input id="aq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by person, action or text" /></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data ? <Spinner /> : (
        <div className="rounded-[24px] bg-surface ring-1 ring-line">
          <ul className="divide-y divide-line">
            {data.items.map((e) => (
              <li key={e.id} className="px-5 py-3">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                    <Tag tone="sky" className="font-mono">{e.action}</Tag>
                    <span>{e.summary}</span>
                    <span className="ml-auto text-sm text-ink-soft">{e.actor} · {when(e.when)}</span>
                  </summary>
                  <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                    <pre className="overflow-auto rounded-xl bg-sunken p-3">{JSON.stringify(e.before ?? null, null, 2)}</pre>
                    <pre className="overflow-auto rounded-xl bg-sunken p-3">{JSON.stringify(e.after ?? null, null, 2)}</pre>
                    <p className="text-ink-soft">Target {e.target} · request {e.request_id || "n/a"}</p>
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {data.items.length === 0 && <p className="px-6 py-10 text-center text-ink-soft">No entries.</p>}
          <p className="border-t border-line px-5 py-3 text-sm text-ink-soft">{data.total} entries</p>
        </div>
      )}
    </div>
  );
}
