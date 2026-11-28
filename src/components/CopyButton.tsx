"use client";

import { useState } from "react";
import { Icon } from "./marks";

export function CopyButton({ text, label, className = "btn outline compact" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      <span aria-live="polite">{done ? "Copied!" : label}</span> <Icon name={done ? "check" : "copy"} size={22} />
    </button>
  );
}

export function ShareButton({ url, title, text, label, className = "btn" }: { url: string; title: string; text: string; label: string; className?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (navigator.share) {
          try {
            await navigator.share({ url, title, text });
            return;
          } catch {
            return;
          }
        }
        await navigator.clipboard?.writeText(url).catch(() => {});
        setMsg("Link copied");
        setTimeout(() => setMsg(null), 2000);
      }}
    >
      <span aria-live="polite">{msg ?? label}</span> <Icon name="share" size={22} />
    </button>
  );
}
