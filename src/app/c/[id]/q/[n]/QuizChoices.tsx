"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/marks";
import { stamp, prefersReducedMotion } from "@/lib/sfx";

/**
 * Answer cards. A tap stamps the card ("NOTED" + thud) and, except on the last question,
 * advances automatically. Keyboard arrow-key changes never auto-advance.
 */
export function QuizChoices({ choices, selected, labelledBy, autoAdvance }: {
  choices: { id: string; text: string }[];
  selected?: string;
  labelledBy: string;
  autoAdvance: boolean;
}) {
  const [stampedId, setStampedId] = useState<string | null>(null);
  const pointer = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldset = useRef<HTMLFieldSetElement>(null);

  const submitted = useRef(false);

  // Cancel a pending auto-advance the moment the form is submitted another way (Next/Back),
  // and on unmount, so a tap followed by a quick "Next" can never submit twice.
  useEffect(() => {
    const form = fieldset.current?.form;
    const cancel = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
    const onPress = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("button")) {
        submitted.current = true;
        cancel();
      }
    };
    const onSubmit = () => {
      submitted.current = true;
      cancel();
    };
    form?.addEventListener("pointerdown", onPress, true);
    form?.addEventListener("click", onPress, true);
    form?.addEventListener("keydown", onPress, true);
    form?.addEventListener("submit", onSubmit, true);
    return () => {
      cancel();
      form?.removeEventListener("pointerdown", onPress, true);
      form?.removeEventListener("click", onPress, true);
      form?.removeEventListener("keydown", onPress, true);
      form?.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  return (
    <fieldset ref={fieldset} data-own-sfx className="choices" aria-labelledby={labelledBy} onPointerDown={() => (pointer.current = true)}>
      {choices.map((ch) => (
        <label key={ch.id} className={`choice${stampedId === ch.id ? " just-stamped" : ""}`}>
          <input
            type="radio"
            name="choice"
            value={ch.id}
            defaultChecked={selected === ch.id}
            onChange={(e) => {
              setStampedId(null);
              requestAnimationFrame(() => setStampedId(ch.id));
              stamp();
              const viaPointer = pointer.current;
              pointer.current = false;
              if (!autoAdvance || !viaPointer) return;
              const form = e.currentTarget.form;
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => {
                timer.current = null;
                if (submitted.current || !form?.isConnected) return;
                submitted.current = true;
                const next = form?.querySelector<HTMLButtonElement>('button[value="next"]');
                form?.requestSubmit(next ?? undefined);
              }, prefersReducedMotion() ? 150 : 520);
            }}
          />
          <span className="letter" aria-hidden="true">{ch.id}</span>
          <span className="txt">{ch.text}</span>
          <span className="stamp-ink" aria-hidden="true">NOTED</span>
          <span className="dot" aria-hidden="true">
            <Icon name="check" size={12} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}
