"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import type { ActivitySummary } from "@/lib/types";
import { ErrorNote, Spinner } from "@/components/ui";
import { ResultsView, type Results } from "@showcase/admin/results-view";
import { useAdmin } from "@showcase/admin/common";

export default function AdminResults() {
  const [activity, setActivity] = useState("");
  const { data: acts } = useAdmin<ActivitySummary[]>("/admin/activities?status=published");
  const { data, error } = useAdmin<Results>(`/admin/results${activity ? `?activity_id=${activity}` : ""}`);
  return (
    <div className="space-y-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Results</h1>
          <p className="mt-1 text-ink-soft">How students did on published games. Results are deleted after 90 days.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="act" className="mb-1.5 block text-[15px] font-medium">Activity</label>
            <select id="act" value={activity} onChange={(e) => setActivity(e.target.value)} className="h-12 min-w-60 rounded-2xl border-2 border-line bg-surface px-4">
              <option value="">All published games</option>
              {acts?.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
          </div>
          <a href={`/api/admin/results.csv${activity ? `?activity_id=${activity}` : ""}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-sunken px-5 font-semibold hover:bg-mint"><Download className="size-4" /> CSV</a>
        </div>
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : data ? <ResultsView data={data} /> : <Spinner />}
    </div>
  );
}
