/*
  Confirms whether a Stripe Checkout Session was actually paid.
  booking-success calls this with ?session_id=... so the confirmation
  page can show "Payment received" only when Stripe says the money is in —
  the URL parameter alone is never trusted.
*/
import { bookingSendConfirmationEmails, confirmationDetailsFromSession } from "../booking-common";
import { STRIPE_SECRET_KEY } from "../config";
import { json } from "../php";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";

  if (STRIPE_SECRET_KEY === "" || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
    return json({ paid: false });
  }

  let session: Record<string, unknown> | null = null;
  try {
    const res = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(sessionId), {
      headers: { Authorization: "Basic " + Buffer.from(`${STRIPE_SECRET_KEY}:`).toString("base64") },
      signal: AbortSignal.timeout(20000),
    });
    session = await res.json().catch(() => null);
  } catch {
    session = null;
  }

  const paid = (session?.payment_status ?? "") === "paid";

  if (paid && session) {
    await bookingSendConfirmationEmails(confirmationDetailsFromSession(session), sessionId, request.headers.get("host") ?? "");
  }

  return json({
    paid,
    amount: typeof session?.amount_total === "number" ? session.amount_total / 100 : null,
  });
}

export const POST = GET;
