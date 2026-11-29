"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Button, ErrorNote, Field, Input, Spinner, Toggle } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useAdmin } from "@showcase/admin/common";

type S = { daily_enabled: boolean; classroom_enabled: boolean; maintenance_message: string };

export default function SiteSettings() {
  const { data, error } = useAdmin<S>("/admin/settings");
  const [form, setForm] = useState<S | null>(null);
  const toast = useToast();
  useEffect(() => setForm(data), [data]);
  if (error) return <div className="py-10"><ErrorNote>{error}</ErrorNote></div>;
  if (!form) return <Spinner />;
  return (
    <div className="max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-3xl font-semibold">Site settings</h1>
        <p className="mt-1 text-ink-soft">Turn features on or off without a redeploy. Changes are logged.</p>
      </div>
      <div className="divide-y divide-line rounded-[24px] bg-surface px-6 ring-1 ring-line">
        <Toggle label="Daily challenge" checked={form.daily_enabled} onChange={(v) => setForm({ ...form, daily_enabled: v })} />
        <Toggle label="Classroom mode" checked={form.classroom_enabled} onChange={(v) => setForm({ ...form, classroom_enabled: v })} />
        <div className="py-5">
          <Field label="Maintenance banner" htmlFor="mm" hint="Shown at the top of every page. Leave empty to hide it.">
            <Input id="mm" value={form.maintenance_message} maxLength={200} onChange={(e) => setForm({ ...form, maintenance_message: e.target.value })} />
          </Field>
        </div>
      </div>
      <Button variant="primary" onClick={async () => { try { await api("/admin/settings", { method: "PUT", body: form }); toast("Settings saved"); } catch (e) { toast(e instanceof ApiError ? e.message : "Couldn't save"); } }}>Save settings</Button>
    </div>
  );
}
