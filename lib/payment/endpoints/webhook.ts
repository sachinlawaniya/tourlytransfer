import crypto from "node:crypto";
import { bookingSendConfirmationEmails, bookingStoreEvent, confirmationDetailsFromSession } from "../booking-common";
import { STRIPE_WEBHOOK_SECRET } from "../config";
import { clean, json, phpInt } from "../php";

export async function POST(request: Request) {
  if (STRIPE_WEBHOOK_SECRET === "") {
    return json({ error: "Webhook secret not configured" }, 503);
  }

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";

  const tm = signature.match(/(?:^|,)t=(\d+)/);
  const sm = signature.match(/(?:^|,)v1=([a-f0-9]+)/i);
  if (!tm || !sm) {
    return json({ error: "Invalid signature header" }, 400);
  }

  const expected = crypto.createHmac("sha256", STRIPE_WEBHOOK_SECRET).update(`${tm[1]}.${payload}`).digest("hex");
  const given = sm[1];
  if (expected.length !== given.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given))) {
    return json({ error: "Signature verification failed" }, 400);
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(payload);
    if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if ((event.type ?? "") === "checkout.session.completed") {
    const session = ((event.data as Record<string, unknown> | undefined)?.object ?? {}) as Record<string, unknown>;
    const host = request.headers.get("host") ?? "";
    await bookingStoreEvent(
      {
        type: "checkout_session_completed",
        session_id: clean(session.id ?? "", 100),
        payment_status: clean(session.payment_status ?? "", 40),
        amount_total: session.amount_total !== undefined && session.amount_total !== null ? phpInt(session.amount_total) / 100 : null,
        currency: clean(session.currency ?? "", 10),
        metadata: session.metadata ?? {},
        source: "stripe_webhook",
      },
      host,
    );

    if ((session.payment_status ?? "") === "paid") {
      await bookingSendConfirmationEmails(confirmationDetailsFromSession(session), String(session.id ?? ""), host);
    }
  }

  return json({ received: true });
}
