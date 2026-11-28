"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/sfx";
import { jiggle } from "@/lib/jiggle";

/** Gives the Exhibit A photo a little physicality: pointer tilt on desktop, gentle sway on scroll. */
export function ExhibitTilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let raf = 0;
    const set = (rx: number, ry: number) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      set(-y * 6, x * 8);
    };
    const onLeave = () => set(0, 0);
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const p = (r.top + r.height / 2) / window.innerHeight - 0.5;
      set(p * 6, 0);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  // Tap the seal (it stamps) or the photo (it boings).
  const onClick = (e: React.MouseEvent) => {
    const t = e.target as Element;
    const seal = t.closest<SVGElement>(".seal");
    if (seal) return jiggle(seal as unknown as HTMLElement, "seal");
    const img = t.closest<HTMLElement>("figure")?.querySelector<HTMLElement>("img");
    if (img) jiggle(img, "photo");
  };
  return (
    <div ref={ref} className="exhibit-tilt" style={{ gridArea: "exhibit" }} onClick={onClick} data-own-sfx>
      {children}
    </div>
  );
}
