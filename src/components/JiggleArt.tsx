"use client";

import { useRef } from "react";
import { jiggle, kindForArt } from "@/lib/jiggle";

const LABELS: Record<string, string> = {
  gavel: "Knock the gavel",
  cat: "Poke the cat",
  paw: "High-five the paw",
  gift: "Shake the present",
  fridge: "Rattle the fridge",
  cheese: "Squish the cheese",
};

/** A tappable court illustration that springs and makes its own sound. */
export function JiggleArt({ src, className, style }: { src: string; className?: string; style?: React.CSSProperties }) {
  const img = useRef<HTMLImageElement>(null);
  const kind = kindForArt(src);
  return (
    <button
      type="button"
      className={`jiggle-art${className ? ` ${className}` : ""}`}
      style={style}
      data-own-sfx
      aria-label={LABELS[kind]}
      title={LABELS[kind]}
      onClick={() => img.current && jiggle(img.current, kind)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt="" draggable={false} />
    </button>
  );
}
