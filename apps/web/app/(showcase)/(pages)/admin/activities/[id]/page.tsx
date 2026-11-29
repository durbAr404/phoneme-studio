"use client";
import { Suspense, use } from "react";
import { History } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ActivityData } from "@/lib/types";
import { Builder } from "@/components/builder/builder";
import { Button, Spinner } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { Panel, useAdmin, when } from "@showcase/admin/common";

export default function EditOfficial({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const { data } = useAdmin<ActivityData>(`/admin/activities/${id}`);
  const { data: versions, reload } = useAdmin<{ version: number; created_at: string; by: string; title: string }[]>(`/admin/activities/${id}/versions`);
  if (!data) return <Spinner />;
  return (
    <div>
      <Suspense>
        <Builder key={id} kind={data.kind} mode="official" officialId={id} />
      </Suspense>
      <Panel title="Version history" className="mt-8" action={<History className="size-5 text-ink-soft" />}>
        <ul className="divide-y divide-line">
          {versions?.map((v, i) => (
            <li key={v.version} className="flex flex-wrap items-center gap-3 py-3">
              <b className="w-12 font-medium">v{v.version}</b>
              <span>{v.title}</span>
              <span className="text-sm text-ink-soft">{when(v.created_at)} by {v.by}</span>
              {i > 0 && (
                <Button size="sm" className="ml-auto" onClick={async () => {
                  try {
                    await api(`/admin/activities/${id}/restore/${v.version}`, { method: "POST" });
                    toast(`Restored version ${v.version}`);
                    window.location.reload();
                  } catch (e) {
                    toast(e instanceof ApiError ? e.message : "Couldn't restore");
                  }
                  void reload();
                }}>Restore</Button>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
