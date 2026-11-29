"use client";
import { cn } from "@/lib/cn";
import { Panel, Stat, when } from "./common";

export type Results = {
  plays: number;
  avg_solved_pct: number;
  avg_minutes: number;
  hardest: { english: string; solved_pct: number; attempts: number }[];
  players: { name: string; solved: number; total: number; minutes: number; when: string }[];
};

export function ResultsView({ data }: { data: Results }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Plays" value={data.plays} />
        <Stat label="Average solved" value={`${data.avg_solved_pct}%`} />
        <Stat label="Average time" value={`${data.avg_minutes} min`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Panel title="Hardest words">
          {data.hardest.length === 0 && <p className="text-ink-soft">No plays yet.</p>}
          <ul className="space-y-4">
            {data.hardest.map((w) => (
              <li key={w.english}>
                <div className="flex justify-between text-[15px]"><span className="font-medium">{w.english}</span><span>{w.solved_pct}% solved</span></div>
                <div className="mt-1.5 h-2.5 rounded-full bg-sunken"><div className={cn("h-full rounded-full", w.solved_pct < 60 ? "bg-present" : "bg-correct")} style={{ width: `${w.solved_pct}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Players">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="text-ink-soft"><tr><th className="py-2 font-medium">Player</th><th className="font-medium">Solved</th><th className="font-medium">Time</th><th className="font-medium">When</th></tr></thead>
              <tbody>
                {data.players.slice(0, 25).map((p, i) => (
                  <tr key={i} className="border-t border-line"><td className="py-2.5">{p.name}</td><td>{p.solved} of {p.total}</td><td>{p.minutes} min</td><td className="text-ink-soft">{when(p.when)}</td></tr>
                ))}
              </tbody>
            </table>
            {data.players.length === 0 && <p className="py-4 text-ink-soft">No plays yet.</p>}
          </div>
        </Panel>
      </div>
    </div>
  );
}
