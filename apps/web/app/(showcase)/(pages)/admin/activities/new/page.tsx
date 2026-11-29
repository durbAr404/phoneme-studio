"use client";
import { Suspense, useState } from "react";
import { Builder } from "@/components/builder/builder";
import { Segmented } from "@/components/ui";
import type { Kind } from "@/lib/types";

export default function NewOfficial() {
  const [kind, setKind] = useState<Kind>("wordle");
  return (
    <div className="pt-6">
      <Segmented label="Game type" value={kind} onChange={setKind} options={[{ value: "wordle", label: "Wordle" }, { value: "wordsearch", label: "Word search" }]} />
      <Suspense>
        <Builder key={kind} kind={kind} mode="official" />
      </Suspense>
    </div>
  );
}
