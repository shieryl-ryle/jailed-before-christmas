"use client";

import { useEffect } from "react";
import { tick } from "@/lib/sfx";

/**
 * Site-wide tap sound for buttons and links. Elements inside [data-own-sfx] (quiz answers, vote
 * buttons, the sound toggle) play their own sound instead. Respects the sound on/off setting.
 */
export function TapSound() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = (e.target as Element | null)?.closest?.("button, a[href], [role='button'], summary, select, input[type='checkbox'], input[type='file'], label.choice, label.pay-opt, label.filter");
      if (!el || el.closest("[data-own-sfx]") || (el as HTMLButtonElement).disabled) return;
      tick();
    };
    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    return () => document.removeEventListener("pointerdown", onDown, { capture: true });
  }, []);
  return null;
}
