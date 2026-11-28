"use client";

import { useActionState } from "react";
import { Icon } from "@/components/marks";
import { savePetition, type PetitionState } from "@/app/public-actions";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";

export function DefenseForm({ no, editId, args, defaultArg, defaultName }: {
  no: string;
  editId: string | null;
  args: { id: string; title: string; sub: string }[];
  defaultArg: string;
  defaultName: string;
}) {
  const [state, action, pending] = useActionState<PetitionState, FormData>(savePetition.bind(null, no, editId), undefined);
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <fieldset className="choices" style={{ gap: 10 }}>
        <legend className="label">Choose your defense</legend>
        {args.map((a) => (
          <label key={a.id} className="choice radio-left">
            <input type="radio" name="argument" value={a.id} defaultChecked={a.id === defaultArg} required />
            <span className="dot" aria-hidden="true" />
            <span className="txt">
              <span className="t1">{a.title}</span>
              <span className="t2">{a.sub}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="label" htmlFor="displayName" style={{ marginTop: 22 }}>Your display name</label>
      <input id="displayName" name="displayName" className="field" defaultValue={defaultName} maxLength={30} autoComplete="nickname" required />
      <p className="hint">This name appears on your public petition.</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="dock">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Drafting…" : "Preview my petition"} <Icon name="arrow-right" size={24} />
        </button>
        <p className="mono center small muted" style={{ margin: 0, fontSize: 12.5 }}>Free to preview · {formatUsd(PRODUCTS.petition.amountCents)} to publish</p>
      </div>
    </form>
  );
}
