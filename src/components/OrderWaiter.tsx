"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Shown when the buyer returns before the provider's webhook: verify, then refresh. */
export function OrderWaiter({ orderId, dark }: { orderId: string; dark?: boolean }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        const j = await r.json();
        if (["fulfilled", "refunded", "refund_required", "cancelled", "failed"].includes(j.status)) {
          router.refresh();
          return;
        }
      } catch {}
      if (!stop) {
        setTries((t) => t + 1);
        setTimeout(tick, 1500);
      }
    };
    const t = setTimeout(tick, 600);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [orderId, router]);
  return (
    <div className="callout" role="status" aria-live="polite" style={dark ? { color: "var(--green)" } : undefined}>
      <b>Confirming your payment…</b>
      <div className="meter" style={{ background: "var(--track)" }}>
        <i style={{ width: `${Math.min(95, 20 + tries * 8)}%`, background: "var(--green)" }} />
      </div>
      <span className="muted small">
        {tries > 12 ? "Still waiting on the payment provider. It's safe to refresh — you will never be charged twice." : "This usually takes a few seconds."}
      </span>
    </div>
  );
}
