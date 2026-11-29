"use client";
import Link from "next/link";
import { ErrorNote, Spinner } from "@/components/ui";
import { BarChart, Panel, Stat, useAdmin } from "@showcase/admin/common";

type Overview = { plays: number; finished_pct: number; players: number; published: number; errors: number; per_day: { day: string; plays: number }[]; top: { title: string; plays: number }[] };

export default function AdminOverview() {
  const { data, error } = useAdmin<Overview>("/admin/overview");
  if (error) return <div className="py-10"><ErrorNote>{error}</ErrorNote></div>;
  if (!data) return <Spinner />;
  return (
    <div className="space-y-5 py-8">
      <h1 className="text-3xl font-semibold">This week</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Plays" value={data.plays} />
        <Stat label="Finished every word" value={`${data.finished_pct}%`} />
        <Stat label="Players" value={data.players} />
        <Stat label="Published games" value={data.published} />
        <Stat label="Errors" value={data.errors} note="from the error log" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Plays per day"><BarChart label="Plays per day" data={data.per_day.map((d) => ({ label: d.day, value: d.plays }))} /></Panel>
        <Panel title="Most played">
          {data.top.length === 0 && <p className="text-ink-soft">No plays yet this week.</p>}
          <ul className="divide-y divide-line">{data.top.map((t) => <li key={t.title} className="flex justify-between py-2.5"><span>{t.title}</span><b className="font-medium tabular-nums">{t.plays}</b></li>)}</ul>
        </Panel>
      </div>
      <div className="flex flex-wrap gap-3 text-[15px]">
        <Link href="/admin/system" className="rounded-full bg-sunken px-4 py-2 font-medium hover:bg-mint">System health</Link>
        <Link href="/admin/security" className="rounded-full bg-sunken px-4 py-2 font-medium hover:bg-mint">Security</Link>
        <Link href="/admin/audit" className="rounded-full bg-sunken px-4 py-2 font-medium hover:bg-mint">Audit log</Link>
      </div>
    </div>
  );
}
