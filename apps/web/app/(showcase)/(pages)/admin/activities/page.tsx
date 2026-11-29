"use client";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ActivitySummary } from "@/lib/types";
import { cn } from "@/lib/cn";
import { ErrorNote, LinkButton, Segmented, Spinner, Tag } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useAdmin } from "@showcase/admin/common";

export default function AdminActivities() {
  const [status, setStatus] = useState("all");
  const { data, error, reload } = useAdmin<ActivitySummary[]>(`/admin/activities?status=${status}`);
  const toast = useToast();
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast(ok);
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "That didn't work");
    }
  };
  return (
    <div className="py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Activities</h1>
          <p className="mt-1 text-ink-soft">Published games show in the public gallery. Featured ones appear first.</p>
        </div>
        <LinkButton href="/admin/activities/new" variant="primary"><Plus className="size-4" /> New official activity</LinkButton>
      </div>
      <Segmented label="Filter" value={status} onChange={setStatus} options={[{ value: "all", label: "All" }, { value: "published", label: "Published" }, { value: "draft", label: "Drafts" }, { value: "featured", label: "Featured" }]} />
      {error && <div className="mt-5"><ErrorNote>{error}</ErrorNote></div>}
      {!data ? <Spinner /> : (
        <div className="mt-5 overflow-x-auto rounded-[24px] bg-surface ring-1 ring-line">
          <table className="w-full text-left text-[15px]">
            <thead className="text-ink-soft"><tr className="border-b border-line"><th className="px-5 py-3 font-medium">Name</th><th className="font-medium">Type</th><th className="font-medium">Status</th><th className="font-medium">Featured</th><th className="font-medium">Plays</th><th className="font-medium">Version</th><th /></tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-3 font-medium">{a.title}</td>
                  <td className="text-ink-soft">{a.kind === "wordle" ? "Wordle" : "Word search"}</td>
                  <td>
                    <button type="button" onClick={() => act(() => api(`/admin/activities/${a.id}`, { method: "PATCH", body: { is_published: !a.is_published } }), a.is_published ? "Unpublished" : "Published")} title="Click to toggle">
                      <Tag tone={a.is_published ? "mint" : "butter"}>{a.is_published ? "Published" : "Draft"}</Tag>
                    </button>
                  </td>
                  <td>
                    <button type="button" aria-label={a.is_featured ? `Unfeature ${a.title}` : `Feature ${a.title}`} onClick={() => act(() => api(`/admin/activities/${a.id}`, { method: "PATCH", body: { is_featured: !a.is_featured } }), a.is_featured ? "Removed from featured" : "Featured")} className="grid size-10 place-items-center rounded-xl hover:bg-sunken">
                      <Star className={cn("size-5", a.is_featured ? "fill-present text-present" : "text-ink-faint")} />
                    </button>
                  </td>
                  <td className="tabular-nums">{a.plays ?? 0}</td>
                  <td className="text-ink-soft">v{a.version}</td>
                  <td className="pr-4 text-right whitespace-nowrap">
                    <Link href={`/admin/activities/${a.id}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sunken px-4 font-medium hover:bg-mint"><Pencil className="size-4" /> Edit</Link>
                    <button type="button" aria-label={`Delete ${a.title}`} onClick={() => window.confirm(`Delete "${a.title}"?`) && act(() => api(`/admin/activities/${a.id}`, { method: "DELETE" }), "Deleted")} className="ml-1 inline-grid size-10 place-items-center rounded-xl text-danger hover:bg-sunken">
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.length === 0 && <p className="px-6 py-10 text-center text-ink-soft">Nothing here yet.</p>}
        </div>
      )}
    </div>
  );
}
