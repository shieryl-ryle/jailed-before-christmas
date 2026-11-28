"use client";

import { useState } from "react";
import { GavelGlyph, PawGlyph } from "@/components/marks";
import { gavel, pop } from "@/lib/sfx";

/** Free vote buttons with a little ceremony: paws burst for clemency, the gavel knocks to uphold. */
export function VoteButtons({ clemencyAction, upholdAction }: { clemencyAction: () => Promise<void>; upholdAction: () => Promise<void> }) {
  const [voting, setVoting] = useState<"clemency" | "uphold" | null>(null);
  return (
    <div className="stack-sm" data-own-sfx>
      <form action={clemencyAction} onSubmit={() => { setVoting("clemency"); [0, 0.07, 0.14].forEach((d) => pop(d)); }}>
        <button className={`btn dark vote-btn${voting === "clemency" ? " voted" : ""}`} type="submit" disabled={!!voting}>
          {voting === "clemency" ? "Clemency noted…" : "Grant clemency"} <PawGlyph width={26} height={26} />
          {voting === "clemency" && (
            <span className="paw-burst" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ ["--a" as string]: `${i * 45}deg` }}><PawGlyph width={16} height={16} /></i>)}
            </span>
          )}
        </button>
      </form>
      <form action={upholdAction} onSubmit={() => { setVoting("uphold"); gavel(); }}>
        <button className={`btn outline vote-btn${voting === "uphold" ? " voted" : ""}`} type="submit" disabled={!!voting}>
          {voting === "uphold" ? "Sentence upheld…" : "Uphold the sentence"} <GavelGlyph width={26} height={26} />
        </button>
      </form>
    </div>
  );
}
