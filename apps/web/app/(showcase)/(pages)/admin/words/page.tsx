"use client";
import { useState } from "react";
import { Check, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button, Dialog, ErrorNote, Field, Input, Spinner, Tag, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { PhonemeTiles, SoundKeyboard } from "@/components/phoneme/keys";
import { Panel, useAdmin, when } from "@showcase/admin/common";

type W = { id: number; english: string; phonemes: string[]; lists: string[] };
type L = { id: number; slug: string; name: string };
type S = { id: number; english: string; phonemes: string[]; source: string; provider: string; confidence: string; created_at: string };

export default function AdminWords() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const { data: words, error, reload } = useAdmin<W[]>(`/admin/words?q=${encodeURIComponent(q)}`);
  const { data: lists } = useAdmin<L[]>("/admin/lists");
  const { data: queue, reload: reloadQueue } = useAdmin<S[]>("/admin/suggestions");
  const [edit, setEdit] = useState<(Partial<W> & { listIds: number[] }) | null>(null);
  const [csv, setCsv] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast(ok);
      await Promise.all([reload(), reloadQueue()]);
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "That didn't work");
      return false;
    }
  };

  const save = async () => {
    if (!edit?.english || !edit.phonemes?.length) return;
    const body = { english: edit.english, phonemes: edit.phonemes, list_ids: edit.listIds };
    const ok = await run(() => (edit.id ? api(`/admin/words/${edit.id}`, { method: "PATCH", body }) : api("/admin/words", { body })), edit.id ? "Word updated" : "Word added");
    if (ok) setEdit(null);
  };

  return (
    <div className="space-y-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Official word lists</h1>
          <p className="mt-1 text-ink-soft">These words appear in everyone&apos;s library.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setCsv("english,sounds\n")}><Upload className="size-4" /> Import CSV</Button>
          <Button variant="primary" onClick={() => setEdit({ english: "", phonemes: [], listIds: [] })}><Plus className="size-4" /> Add a word</Button>
        </div>
      </div>
      {queue && queue.length > 0 && (
        <Panel title={`Suggestions to review (${queue.length})`}>
          <ul className="divide-y divide-line">
            {queue.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-4 py-3">
                <b className="w-28 font-medium">{s.english}</b>
                <PhonemeTiles phonemes={s.phonemes} />
                <Tag tone={s.source === "ai" ? "lilac" : "sky"}>{s.source === "ai" ? `AI · ${s.confidence}` : "From a teacher"}</Tag>
                <span className="text-sm text-ink-soft">{when(s.created_at)}</span>
                <span className="ml-auto flex gap-2">
                  <Button size="sm" variant="primary" onClick={() => run(() => api(`/admin/suggestions/${s.id}/approve`, { method: "POST" }), `Added ${s.english}`)}><Check className="size-4" /> Approve</Button>
                  <Button size="sm" onClick={() => run(() => api(`/admin/suggestions/${s.id}/reject`, { method: "POST" }), "Rejected")}><X className="size-4" /> Reject</Button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <div className="w-full sm:w-80"><label htmlFor="wq" className="sr-only">Search words</label><Input id="wq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search words" /></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!words ? <Spinner /> : (
        <div className="overflow-x-auto rounded-[24px] bg-surface ring-1 ring-line">
          <table className="w-full text-left text-[15px]">
            <thead className="text-ink-soft"><tr className="border-b border-line"><th className="px-5 py-3 font-medium">Word</th><th className="font-medium">Sounds</th><th className="font-medium">Lists</th><th /></tr></thead>
            <tbody>
              {words.map((w) => (
                <tr key={w.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-2.5 font-medium">{w.english}</td>
                  <td><PhonemeTiles phonemes={w.phonemes} /></td>
                  <td>{w.lists.map((l) => <Tag key={l} className="mr-1">{lists?.find((x) => x.slug === l)?.name ?? l}</Tag>)}</td>
                  <td className="pr-4 text-right whitespace-nowrap">
                    <button type="button" aria-label={`Edit ${w.english}`} onClick={() => setEdit({ ...w, listIds: (lists ?? []).filter((l) => w.lists.includes(l.slug)).map((l) => l.id) })} className="inline-grid size-10 place-items-center rounded-xl hover:bg-sunken"><Pencil className="size-4" /></button>
                    <button type="button" aria-label={`Delete ${w.english}`} onClick={() => window.confirm(`Delete ${w.english}?`) && run(() => api(`/admin/words/${w.id}`, { method: "DELETE" }), "Deleted")} className="inline-grid size-10 place-items-center rounded-xl text-danger hover:bg-sunken"><Trash2 className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit word" : "Add a word"} wide>
        {edit && (
          <div className="space-y-5">
            <Field label="Spelling" htmlFor="sp"><Input id="sp" value={edit.english} onChange={(e) => setEdit({ ...edit, english: e.target.value })} /></Field>
            <div className="flex min-h-16 items-center gap-3 rounded-2xl bg-sunken p-3">
              {edit.phonemes?.length ? <PhonemeTiles phonemes={edit.phonemes} size="md" /> : <span className="text-ink-soft">Tap sounds below</span>}
              {!!edit.phonemes?.length && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setEdit({ ...edit, phonemes: edit.phonemes!.slice(0, -1) })}>Undo</Button>}
            </div>
            <SoundKeyboard onPress={(s) => setEdit({ ...edit, phonemes: [...(edit.phonemes ?? []), s].slice(0, 12) })} />
            <div>
              <p className="mb-2 text-[15px] font-medium">Lists</p>
              <div className="flex flex-wrap gap-2">
                {lists?.map((l) => {
                  const on = edit.listIds.includes(l.id);
                  return <button key={l.id} type="button" aria-pressed={on} onClick={() => setEdit({ ...edit, listIds: on ? edit.listIds.filter((x) => x !== l.id) : [...edit.listIds, l.id] })} className={on ? "h-10 rounded-full bg-ink px-4 text-paper" : "h-10 rounded-full bg-sunken px-4"}>{l.name}</button>;
                })}
              </div>
            </div>
            <p className="rounded-2xl bg-mint px-4 py-3 text-mint-ink">Every symbol is checked against the 44 HCE sounds when you save.</p>
            <div className="flex justify-end gap-2"><Button onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" onClick={save}>Save word</Button></div>
          </div>
        )}
      </Dialog>
      <Dialog open={csv !== null} onClose={() => setCsv(null)} title="Import words from CSV">
        <p className="mb-3 text-ink-soft">One word per line: the spelling, a comma, then its sounds. Rows that can&apos;t be read are listed, not imported.</p>
        <Textarea value={csv ?? ""} onChange={(e) => setCsv(e.target.value)} className="min-h-48 font-mono" aria-label="CSV" />
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setCsv(null)}>Cancel</Button>
          <Button variant="primary" onClick={async () => {
            try {
              const r = await api<{ added: number; skipped: number; errors: { line: number; error: string }[] }>("/admin/words/import", { text: csv ?? "" });
              toast(`Added ${r.added}, skipped ${r.skipped}${r.errors.length ? `, ${r.errors.length} rows had problems` : ""}`);
              setCsv(null);
              await reload();
            } catch (e) {
              toast(e instanceof ApiError ? e.message : "Import failed");
            }
          }}>Import</Button>
        </div>
      </Dialog>
    </div>
  );
}
