"use client";
import { useEffect } from "react";
import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { ErrorNote, Spinner, Tag } from "@/components/ui";
import { Panel, Stat, useAdmin, when } from "@showcase/admin/common";

type System = {
  status: string; release: string; env: string; db_latency_ms: number; requests_24h: number; error_rate_pct: number; rate_limited_24h: number;
  slowest_routes: { route: string; requests: number; p50_ms: number; p95_ms: number }[];
  web_vitals_p75: Record<string, number>;
  recent_errors: { message: string; route: string; count: number; last_seen: string; request_id: string }[];
  integrations: { sentry: boolean; redis: boolean; alerts: boolean };
};
const VITAL_GOOD: Record<string, [number, string]> = { LCP: [2500, "ms"], INP: [200, "ms"], CLS: [0.1, ""], FCP: [1800, "ms"], TTFB: [800, "ms"] };

export default function SystemHealth() {
  const { data, error, reload } = useAdmin<System>("/admin/system");
  useEffect(() => {
    const t = setInterval(reload, 30000);
    return () => clearInterval(t);
  }, [reload]);
  if (error) return <div className="py-10"><ErrorNote>{error}</ErrorNote></div>;
  if (!data) return <Spinner />;
  const Ok = ({ on }: { on: boolean }) => (on ? <CheckCircle2 className="size-5 text-correct" /> : <XCircle className="size-5 text-ink-faint" />);
  return (
    <div className="space-y-5 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">System health</h1>
        <Tag tone="mint">All systems {data.status}</Tag>
        <span className="text-sm text-ink-soft">Release {data.release} · {data.env} · refreshes every 30 s</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Requests, last 24 h" value={data.requests_24h.toLocaleString()} />
        <Stat label="Server error rate" value={`${data.error_rate_pct}%`} note="5xx responses" />
        <Stat label="Database latency" value={`${data.db_latency_ms} ms`} />
        <Stat label="Rate-limited requests" value={data.rate_limited_24h} note="429 responses, last 24 h" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Slowest API routes (24 h)">
          <table className="w-full text-left text-[15px]">
            <thead className="text-ink-soft"><tr><th className="py-2 font-medium">Route</th><th className="text-right font-medium">Requests</th><th className="text-right font-medium">p50</th><th className="text-right font-medium">p95</th></tr></thead>
            <tbody>{data.slowest_routes.map((r) => <tr key={r.route} className="border-t border-line"><td className="py-2.5 font-mono text-sm">{r.route}</td><td className="text-right tabular-nums">{r.requests}</td><td className="text-right tabular-nums">{r.p50_ms} ms</td><td className="text-right tabular-nums">{r.p95_ms} ms</td></tr>)}</tbody>
          </table>
        </Panel>
        <Panel title="Real-user page speed (p75, 7 days)">
          {Object.keys(data.web_vitals_p75).length === 0 && <p className="text-ink-soft">No samples yet. Browsers report these as people use the site.</p>}
          <ul className="divide-y divide-line">
            {Object.entries(data.web_vitals_p75).map(([k, v]) => {
              const [good, unit] = VITAL_GOOD[k] ?? [Infinity, ""];
              return <li key={k} className="flex items-center justify-between py-2.5"><span className="font-medium">{k}</span><span className="flex items-center gap-2 tabular-nums">{v}{unit} <Tag tone={v <= good ? "mint" : "peach"}>{v <= good ? "Good" : "Needs work"}</Tag></span></li>;
            })}
          </ul>
        </Panel>
      </div>
      <Panel title="Recent errors">
        {data.recent_errors.length === 0 ? <p className="text-ink-soft">No errors recorded.</p> : (
          <ul className="divide-y divide-line">
            {data.recent_errors.map((e) => (
              <li key={e.request_id + e.route} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto]">
                <span><span className="font-medium">{e.message}</span><br /><span className="font-mono text-sm text-ink-soft">{e.route} · request {e.request_id.slice(0, 12)}</span></span>
                <span className="text-sm text-ink-soft">{e.count}× · last {when(e.last_seen)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Integrations">
        <ul className="grid gap-3 sm:grid-cols-2">
          <li className="flex items-center gap-2"><Ok on={data.integrations.sentry} /> Sentry error tracking <a href="https://sentry.io" className="ml-1 text-ink-soft hover:text-ink" aria-label="Open Sentry"><ExternalLink className="size-4" /></a></li>
          <li className="flex items-center gap-2"><Ok on={data.integrations.redis} /> Shared rate limiting (Redis)</li>
          <li className="flex items-center gap-2"><Ok on={data.integrations.alerts} /> Alert webhook</li>
          <li className="flex items-center gap-2"><ExternalLink className="size-5 text-ink-soft" /> <a href="https://vercel.com/dashboard" className="underline decoration-primary underline-offset-4">Vercel Analytics and logs</a></li>
        </ul>
      </Panel>
    </div>
  );
}
