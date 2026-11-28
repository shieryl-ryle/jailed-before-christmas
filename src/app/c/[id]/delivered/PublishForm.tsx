"use client";

import { useActionState } from "react";
import { Icon } from "@/components/marks";
import { keepPrivate, publishCase, type FormState } from "@/app/actions";

export function PublishForm({ caseId, dogName, countries, defaultCountry, defaultPetitions }: {
  caseId: string;
  dogName: string;
  countries: string[];
  defaultCountry: string;
  defaultPetitions: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(publishCase.bind(null, caseId), undefined);
  return (
    <section aria-labelledby="jury-h" style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div className="row between" style={{ alignItems: "center" }}>
        <h2 id="jury-h" className="display xs" style={{ textTransform: "none", fontSize: 34 }}>
          Invite a <span className="it">jury?</span>
        </h2>
        <span className="chip">OPTIONAL</span>
      </div>
      <p className="muted" style={{ margin: "8px 0 20px" }}>
        Make {dogName}&apos;s portrait, trial and verdict public in your country&apos;s fictional pet court.
      </p>
      <form action={action} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <label className="label" htmlFor="country">Country court</label>
        <div className="select-wrap">
          <span className="lead-icon"><Icon name="globe" size={22} /></span>
          <select id="country" name="country" defaultValue={defaultCountry}>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="chev"><Icon name="chevron-down" size={20} /></span>
        </div>
        <div className="row between" style={{ marginTop: 22, alignItems: "flex-start" }}>
          <label htmlFor="petitions">
            <b style={{ display: "block", fontSize: 15.5 }}>Allow defense petitions</b>
            <span className="muted" style={{ fontSize: 13.5 }}>Visitors can publish a signed defense.</span>
          </label>
          <span className="toggle">
            <input id="petitions" name="petitions" type="checkbox" role="switch" defaultChecked={defaultPetitions} />
            <span />
          </span>
        </div>
        {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        <div className="dock">
          <button className="btn dark" type="submit" disabled={pending}>
            {pending ? "Publishing…" : `Publish ${dogName}’s case`} <Icon name="building" size={24} />
          </button>
          <button className="textlink center" type="submit" formAction={keepPrivate.bind(null, caseId)}>
            Keep my case private <Icon name="lock" size={18} />
          </button>
        </div>
      </form>
    </section>
  );
}
