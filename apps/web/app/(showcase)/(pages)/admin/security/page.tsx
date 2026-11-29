"use client";
import { ApiError, api } from "@/lib/api";
import { ErrorNote, Button, Spinner, Tag } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { Panel, Stat, useAdmin, when } from "@showcase/admin/common";

type Sec = {
  failed_logins_7d: number; lockouts_7d: number; sample: boolean;
  events: { kind: string; email: string; reason: string; when: string }[];
  sessions: { id: string; email: string; role: string; last_seen_at: string; user_agent: string }[];
};
const TONE: Record<string, "mint" | "peach" | "butter" | "plain"> = { login_success: "mint", login_failed: "peach", lockout: "peach", logout: "plain", demo_login: "butter" };

export default function Security() {
  const { data, error, reload } = useAdmin<Sec>("/admin/security");
  const toast = useToast();
  if (error) return <div className="py-10"><ErrorNote>{error}</ErrorNote></div>;
  if (!data) return <Spinner />;
  return (
    <div className="space-y-5 py-8">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-semibold">Security</h1>
        {data.sample && <Tag tone="butter">Sample data</Tag>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Failed sign-ins, 7 days" value={data.failed_logins_7d} />
        <Stat label="Lockouts, 7 days" value={data.lockouts_7d} note="8 failures in 15 min locks an address" />
        <Stat label="Active sessions" value={data.sessions.length} />
      </div>
      <Panel title="Active sessions">
        <ul className="divide-y divide-line">
          {data.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="font-medium">{s.email || "unknown"}</span>
              <Tag tone={s.role === "admin" ? "lilac" : "sky"}>{s.role}</Tag>
              <span className="truncate text-sm text-ink-soft">{s.user_agent.slice(0, 60)}</span>
              <span className="ml-auto text-sm text-ink-soft">active {when(s.last_seen_at)}</span>
              <Button size="sm" onClick={async () => { try { await api(`/admin/sessions/${s.id}`, { method: "DELETE" }); toast("Signed out"); void reload(); } catch (e) { toast(e instanceof ApiError ? e.message : "Couldn't sign out"); } }}>Sign out</Button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Recent sign-in activity">
        <ul className="divide-y divide-line">
          {data.events.map((e, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 py-2.5 text-[15px]">
              <Tag tone={TONE[e.kind] ?? "plain"}>{e.kind.replace("_", " ")}</Tag>
              <span>{e.email || "anonymous"}</span>
              <span className="text-ink-soft">{e.reason}</span>
              <span className="ml-auto text-sm text-ink-soft">{when(e.when)}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
