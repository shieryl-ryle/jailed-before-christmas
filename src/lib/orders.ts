import { config } from "./config";
import { petitionsOpen } from "./final";
import { q, one, tx } from "./db";
import { newId } from "./ids";
import { paymentProvider, PRODUCTS, type PaymentMethodKind, type ProductKind, type VerifiedEvent } from "./payments";
import { appealVerdict, type CaseRow, type RenderRow } from "./cases";

export interface OrderRow {
  id: string;
  kind: ProductKind;
  case_id: string;
  render_id: string | null;
  petition_id: string | null;
  amount_cents: number;
  currency: string;
  status: "created" | "pending" | "paid" | "fulfilled" | "cancelled" | "failed" | "refund_required" | "refunded";
  provider: string;
  provider_session_id: string | null;
  provider_payment_id: string | null;
  customer_email: string | null;
  note: string | null;
  created_at: string;
  paid_at: string | null;
  fulfilled_at: string | null;
}

export class OrderError extends Error {}

export async function getOrder(id: string) {
  return one<OrderRow>(`select * from orders where id=$1`, [id]);
}

export async function fulfilledFilmOrder(caseId: string, renderId?: string | null) {
  return one<OrderRow>(
    // A paid appeal includes its new film, so it counts as a film purchase for that render.
    `select * from orders where case_id=$1 and kind in ('film','appeal') and status='fulfilled' ${renderId ? "and render_id=$2" : ""}
     order by fulfilled_at desc limit 1`,
    renderId ? [caseId, renderId] : [caseId],
  );
}

async function startCheckout(order: OrderRow, successPath: string, cancelPath: string, method?: PaymentMethodKind) {
  const provider = paymentProvider();
  const sep = successPath.includes("?") ? "&" : "?";
  const { url, sessionId } = await provider.createCheckout({
    orderId: order.id,
    kind: order.kind,
    successUrl: `${config.appUrl}${successPath}${sep}order=${order.id}`,
    cancelUrl: `${config.appUrl}${cancelPath}`,
    preferredMethod: method,
  });
  await q(`update orders set status='pending', provider_session_id=$2, updated_at=now() where id=$1`, [order.id, sessionId]);
  return url;
}

export async function createFilmCheckout(c: CaseRow, render: RenderRow, method?: PaymentMethodKind) {
  if (!config.checkoutEnabled) throw new OrderError("Checkout is paused. Please try again shortly.");
  if (render.status !== "ready" || render.case_id !== c.id) throw new OrderError("The trial film is still rendering.");
  const paid = await fulfilledFilmOrder(c.id, render.id);
  if (paid) return { alreadyPaid: paid };
  const p = PRODUCTS.film;
  const id = `ord_${newId(10)}`;
  const [order] = await q<OrderRow>(
    `insert into orders (id, kind, case_id, render_id, amount_cents, currency, provider) values ($1,'film',$2,$3,$4,$5,$6) returning *`,
    [id, c.id, render.id, p.amountCents, p.currency, paymentProvider().name],
  );
  const url = await startCheckout(order, `/c/${c.id}/delivered`, `/c/${c.id}/checkout?cancelled=1`, method);
  return { url };
}

/** Appeal to Santa: a new charge, verdict and film for a case that already has a verdict. */
export async function createAppealCheckout(c: CaseRow) {
  if (!config.checkoutEnabled) throw new OrderError("Checkout is paused. Please try again shortly.");
  if (!c.current_verdict_id) throw new OrderError("There's no verdict to appeal yet.");
  if (c.taken_down_at) throw new OrderError("This case can't be appealed.");
  const p = PRODUCTS.appeal;
  const id = `ord_${newId(10)}`;
  const [order] = await q<OrderRow>(
    `insert into orders (id, kind, case_id, amount_cents, currency, provider, note) values ($1,'appeal',$2,$3,$4,$5,$6) returning *`,
    [id, c.id, p.amountCents, p.currency, paymentProvider().name, `appeal of verdict ${c.current_verdict_id}`],
  );
  const url = await startCheckout(order, `/c/${c.id}/appeal`, `/c/${c.id}/appeal?cancelled=1`);
  return { url };
}

export async function createPetitionCheckout(petitionId: string, caseNo: string) {
  if (!config.checkoutEnabled) throw new OrderError("Checkout is paused. Please try again shortly.");
  return tx(async (query) => {
    const [p] = await query<{ id: string; case_id: string; status: string; order_id: string | null }>(
      `select * from petitions where id=$1 for update`,
      [petitionId],
    );
    if (!p) throw new OrderError("Petition not found.");
    if (p.status === "published") return { alreadyPublished: true as const };
    const [c] = await query<CaseRow>(`select * from cases where id=$1`, [p.case_id]);
    if (!c?.published_at || c.taken_down_at || !petitionsOpen(c))
      throw new OrderError("This case isn't accepting petitions right now. You have not been charged.");
    const pr = PRODUCTS.petition;
    const id = `ord_${newId(10)}`;
    const [order] = await query<OrderRow>(
      `insert into orders (id, kind, case_id, petition_id, amount_cents, currency, provider) values ($1,'petition',$2,$3,$4,$5,$6) returning *`,
      [id, c.id, p.id, pr.amountCents, pr.currency, paymentProvider().name],
    );
    await query(`update petitions set status='pending_payment', updated_at=now() where id=$1 and status='draft'`, [p.id]);
    return { order };
  }).then(async (r): Promise<{ alreadyPublished: true } | { url: string }> => {
    if ("alreadyPublished" in r) return { alreadyPublished: true };
    const url = await startCheckout(r.order, `/petitions/${petitionId}/filed`, `/cases/${caseNo}/petition/${petitionId}?cancelled=1`);
    return { url };
  });
}

/**
 * Fulfil a verified payment. Idempotent: duplicate webhooks, early returns and retries all
 * converge on one fulfilment. Returns the final order status.
 */
export async function fulfillOrder(
  orderId: string,
  ev: {
    paymentId?: string;
    email?: string;
    amountCents?: number;
    amountCandidates?: number[];
    currency?: string;
    sessionId?: string;
    productVerified?: boolean;
  },
) {
  const result = await tx(async (query) => {
    const [o] = await query<OrderRow>(`select * from orders where id=$1 for update`, [orderId]);
    if (!o) return { status: "missing" as const };
    if (["fulfilled", "refunded", "refund_required"].includes(o.status)) return { status: o.status, order: o };
    // The order is paid if the payment belongs to the checkout session we created for it (which fixes
    // product + price), or the provider confirms the product; otherwise the USD amount must match.
    const trusted = (!!ev.sessionId && ev.sessionId === o.provider_session_id) || ev.productVerified === true;
    const amounts = ev.amountCandidates ?? (ev.amountCents != null ? [ev.amountCents] : null);
    if (!trusted && amounts && (!amounts.includes(o.amount_cents) || (ev.currency ?? o.currency).toLowerCase() !== o.currency)) {
      await query(`update orders set status='failed', note=$2, updated_at=now() where id=$1`, [o.id, `amount mismatch ${ev.amountCents} ${ev.currency}`]);
      return { status: "failed" as const, order: o };
    }
    await query(
      `update orders set status='paid', paid_at=coalesce(paid_at, now()), provider_payment_id=coalesce($2, provider_payment_id),
       customer_email=coalesce($3, customer_email), updated_at=now() where id=$1`,
      [o.id, ev.paymentId ?? null, ev.email ?? null],
    );

    const refund = async (why: string) => {
      await query(`update orders set status='refund_required', note=$2, updated_at=now() where id=$1`, [o.id, why]);
      return { status: "refund_required" as const, order: o };
    };

    if (o.kind === "appeal") {
      // Exactly one new verdict per paid appeal (the order row is locked above).
      const { renderId } = await appealVerdict(o.case_id, query);
      await query(`update orders set status='fulfilled', fulfilled_at=now(), render_id=$2, updated_at=now() where id=$1`, [o.id, renderId]);
      if (ev.email) await query(`update cases set owner_email=coalesce(owner_email, $2) where id=$1`, [o.case_id, ev.email]);
      return { status: "fulfilled" as const, order: o };
    }

    if (o.kind === "film") {
      const [dup] = await query(
        `select id from orders where case_id=$1 and render_id=$2 and kind='film' and status='fulfilled' and id<>$3 limit 1`,
        [o.case_id, o.render_id, o.id],
      );
      if (dup) return refund("duplicate purchase of the same film");
      await query(`update orders set status='fulfilled', fulfilled_at=now(), updated_at=now() where id=$1`, [o.id]);
      if (ev.email) await query(`update cases set owner_email=coalesce(owner_email, $2) where id=$1`, [o.case_id, ev.email]);
      return { status: "fulfilled" as const, order: o };
    }

    // Petition: publish exactly one filing, only if the case can still receive it.
    const [p] = await query<{ id: string; status: string; case_id: string }>(`select * from petitions where id=$1 for update`, [o.petition_id]);
    const [c] = await query<CaseRow>(`select * from cases where id=$1 for update`, [o.case_id]);
    if (!p || p.status === "published" || p.status === "removed") return refund("petition already filed or removed");
    if (!c?.published_at || c.taken_down_at || !petitionsOpen(c)) {
      await query(`update petitions set status='refund_required', updated_at=now() where id=$1`, [p.id]);
      return refund("case unpublished or petitions closed before payment completed");
    }
    await query(`update petitions set status='published', order_id=$2, published_at=now(), updated_at=now() where id=$1`, [p.id, o.id]);
    await query(`update orders set status='fulfilled', fulfilled_at=now(), updated_at=now() where id=$1`, [o.id]);
    return { status: "fulfilled" as const, order: o };
  });

  if (result.status === "refund_required") await issueRefund(orderId);
  if (result.status === "fulfilled" && result.order?.kind === "appeal") {
    // A published case gets a fresh share kit once the appeal film is ready.
    const { queueShareKit } = await import("./worker");
    await queueShareKit(result.order.case_id);
  }
  return result.status;
}

export async function issueRefund(orderId: string) {
  const o = await getOrder(orderId);
  if (!o || o.status === "refunded" || !o.provider_payment_id) return;
  try {
    await paymentProvider().refund(o.provider_payment_id, o.id);
    await markRefunded(o.id);
  } catch (e) {
    // Stays refund_required; visible in /admin for a manual retry.
    console.error("[refund] failed for", orderId, e);
  }
}

export async function markRefunded(orderId: string) {
  await tx(async (query) => {
    const [o] = await query<OrderRow>(`update orders set status='refunded', updated_at=now() where id=$1 returning *`, [orderId]);
    if (o?.petition_id) {
      await query(
        `update petitions set status=case when status='published' and order_id=$2 then 'refunded' when status in ('pending_payment','refund_required') then 'refunded' else status end, updated_at=now() where id=$1`,
        [o.petition_id, o.id],
      );
    }
  });
}

/** Buyer came back before the webhook: ask the provider directly, then fulfil if paid. */
export async function reconcileOrder(orderId: string) {
  const o = await getOrder(orderId);
  if (!o || !o.provider_session_id || !["created", "pending", "paid"].includes(o.status)) return o?.status;
  const s = await paymentProvider().getSession(o.provider_session_id);
  if (s.paid) return fulfillOrder(o.id, s);
  if (s.expired) {
    await q(`update orders set status='cancelled', updated_at=now() where id=$1 and status in ('created','pending')`, [o.id]);
    if (o.petition_id) await q(`update petitions set status='draft' where id=$1 and status='pending_payment'`, [o.petition_id]);
    return "cancelled";
  }
  return o.status;
}

/** Apply a verified provider event exactly once. */
export async function handleProviderEvent(provider: string, ev: VerifiedEvent) {
  const inserted = await q(
    `insert into webhook_events (provider, event_id, event_type) values ($1,$2,$3) on conflict do nothing returning event_id`,
    [provider, ev.id, ev.type],
  );
  if (!inserted.length) return "duplicate";
  let orderId = ev.orderId;
  if (!orderId && ev.paymentId) orderId = (await one<{ id: string }>(`select id from orders where provider_payment_id=$1`, [ev.paymentId]))?.id;
  if (!orderId) return "no-order";
  try {
    if (ev.type === "paid") return await fulfillOrder(orderId, ev);
    if (ev.type === "expired") {
      await q(`update orders set status='cancelled', updated_at=now() where id=$1 and status in ('created','pending')`, [orderId]);
      const o = await getOrder(orderId);
      if (o?.petition_id) await q(`update petitions set status='draft' where id=$1 and status='pending_payment'`, [o.petition_id]);
      return "cancelled";
    }
    if (ev.type === "refunded") {
      await markRefunded(orderId);
      return "refunded";
    }
    return "ignored";
  } catch (e) {
    // Let the provider retry: forget the event so the retry is processed.
    await q(`delete from webhook_events where provider=$1 and event_id=$2`, [provider, ev.id]);
    throw e;
  }
}
