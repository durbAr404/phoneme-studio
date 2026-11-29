"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, GraduationCap } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ActivitySummary } from "@/lib/types";
import { ErrorNote, PageHeader, Spinner } from "@/components/ui";
import { ResultsView, type Results } from "@showcase/admin/results-view";
import { ActivityCard } from "@/components/play/activity-card";

type Demo = { teacher: { name: string; email: string }; activities: ActivitySummary[]; results: Results };

/** What a signed-in teacher would see, filled with sample data. Read-only and public. */
export function TeacherDemo() {
  const [data, setData] = useState<Demo | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Demo>("/demo/teacher").then(setData).catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the demo"));
  }, []);
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[22px] bg-butter px-5 py-3.5 text-butter-ink">
        <Eye className="size-5" />
        <span><b className="font-semibold">Teacher demo.</b> This is sample data showing what a teacher account looks like. Sign-in is off on this site.</span>
        <Link href="/developers#teacher" className="ml-auto font-medium underline underline-offset-4">How it works</Link>
      </div>
      <PageHeader
        title="Class dashboard"
        description={data ? <span className="inline-flex items-center gap-2"><GraduationCap className="size-5" /> Signed in as {data.teacher.name} ({data.teacher.email})</span> : "Loading the sample account…"}
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <Spinner />}
      {data && (
        <div className="space-y-12">
          <section>
            <h2 className="mb-1 text-2xl font-semibold">Games in this account</h2>
            <p className="mb-5 text-ink-soft">Synced from every device the teacher uses. Opening one plays it.</p>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.activities.map((a) => <ActivityCard key={a.id} a={a} href={`/play/${a.id}`} />)}
            </div>
          </section>
          <section>
            <h2 className="mb-1 text-2xl font-semibold">Class results</h2>
            <p className="mb-5 text-ink-soft">Scores from students who played the shared games. Players are anonymous unless they add a nickname.</p>
            <ResultsView data={data.results} />
          </section>
        </div>
      )}
    </div>
  );
}
