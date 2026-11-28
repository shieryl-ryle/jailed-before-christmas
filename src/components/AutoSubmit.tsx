"use client";

import { useEffect } from "react";

/** Submit a GET filter form whenever one of its selects changes. */
export function AutoSubmit({ formId }: { formId: string }) {
  useEffect(() => {
    const f = document.getElementById(formId) as HTMLFormElement | null;
    if (!f) return;
    const on = () => f.requestSubmit();
    f.addEventListener("change", on);
    return () => f.removeEventListener("change", on);
  }, [formId]);
  return null;
}

/** Periodically refresh server data (live jury totals). */
export { AutoRefresh } from "./AutoRefresh";
