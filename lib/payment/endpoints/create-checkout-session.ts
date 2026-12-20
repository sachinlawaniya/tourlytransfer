/*
  Creates a Stripe Checkout Session for a booking and returns its URL.

  Security model:
  - The price is recomputed HERE, server-side, from the same rate tables the
    site uses (see FLEET_RATES / ROUTE_DATA in app.js). The browser's price
    is never trusted, so nobody can pay €1 for a Salzburg transfer by
    editing the page.
  - Journey inputs are validated against whitelists before use.
  - Returns {"enabled": false} when no Stripe key is configured, which tells
    the front end to fall back to the no-payment booking request flow.
*/
import { bookingStoreEvent } from "../booking-common";
import { STRIPE_SECRET_KEY } from "../config";
import {
  asciiLower,
  baseUrl,
  clean,
  httpBuildQuery,
  isValidEmail,
  json,
  nowSeconds,
  numberFormat,
  phpEmpty,
  phpInt,
  phpRound,
  phpString,
  readJsonBody,
  strtotime,
} from "../php";
import {
  FLEET_RATES,
  InvalidArgumentError,
  airportQuote,
  bookingFareBreakdown,
  canonicalBookingLocation,
  isSupportedDayTripRoute,
  isVehicleKey,
  normalizeRouteKey,
  type AirportQuote,
  type FareBreakdown,
} from "../pricing";

export async function POST(request: Request) {
  const input = await readJsonBody(request);

  const tab = phpString(input.tab ?? "");
  const vehicle = phpString(input.vehicle ?? "");
  const route = normalizeRouteKey(clean(input.route ?? "", 100));
  const hours = Math.max(2, Math.min(12, phpInt(input.hours ?? 3)));
  const tripType = (input.tripType ?? "oneway") === "return" ? "return" : "oneway";
  const extraMinutes = Math.max(0, Math.min(240, phpInt(input.extraMinutes ?? 0)));
  const waterPreference = clean(input.waterPreference ?? "", 60);
  const pickup = clean(input.pickup ?? "");
  const dropoff = clean(input.dropoff ?? "");
  const pickupExact = clean(input.pickupExact ?? "");
  const dropoffExact = clean(input.dropoffExact ?? "");
  const name = clean(input.name ?? "", 100);
  const phone = clean(input.phone ?? "", 50);
  const date = clean(input.date ?? "");
  const time = clean(input.time ?? "");
  const flight = clean(input.flight ?? "");
  const service = clean(input.service ?? "Chauffeur Transfer");
  const email = clean(input.email ?? "", 200);
  const passengers = Math.max(1, phpInt(input.passengers ?? 1));
  const luggage = Math.max(0, phpInt(input.luggage ?? 0));
  const luggageNotes = clean(input.luggageNotes ?? "");
  const babySeat = !phpEmpty(input.babySeat);
  const childSeatCount = Math.max(1, Math.min(16, phpInt(input.childSeatCount ?? 1)));
  const promoCode = clean(input.promoCode ?? "", 40);
  const childSeatDetails = clean(input.childSeatDetails ?? "");

  if (!isVehicleKey(vehicle) || !["airport", "intercity", "hourly"].includes(tab)) {
    return json({ error: "Invalid booking details" }, 400);
  }
  if (passengers > FLEET_RATES[vehicle].maxPassengers || luggage > FLEET_RATES[vehicle].maxLuggage) {
    return json({ error: "The selected vehicle does not have enough passenger or luggage capacity." }, 400);
  }
  if (babySeat && childSeatCount > passengers) {
    return json({ error: "The number of child seats cannot exceed the passenger count." }, 400);
  }
  if (!isValidEmail(email)) {
    return json({ error: "A valid email address is required" }, 400);
  }
  if (tab === "airport" && (pickup === "" || dropoff === "")) {
    return json({ error: "Pickup and drop-off addresses are required." }, 400);
  }
  if (tab === "intercity" && !isSupportedDayTripRoute(pickup, route)) {
    return json({ requiresEnquiry: true, error: "This day trip needs a custom quote. Please send an enquiry instead of paying online." }, 422);
  }
  if (tab === "hourly" && canonicalBookingLocation(pickup) === null) {
    return json({ requiresEnquiry: true, error: "A custom pickup needs a manual quote instead of paying online." }, 422);
  }
  if (tab !== "hourly" && pickup !== "" && dropoff !== "") {
    const normP = asciiLower(pickup.replace(/[^a-z0-9]/gi, "").trim());
    const normD = asciiLower(dropoff.replace(/[^a-z0-9]/gi, "").trim());
    if (normP === normD) {
      return json({ error: "Pickup and drop-off locations cannot be identical. Please enter different locations." }, 400);
    }
  }

  if (date !== "" && time !== "") {
    const pickupTs = strtotime(`${date} ${time}`);
    if (pickupTs !== null && pickupTs < nowSeconds() + 12 * 3600 - 300) {
      return json({ error: "Bookings require at least 12 hours advance notice." }, 400);
    }
  }

  if (STRIPE_SECRET_KEY === "") {
    return json({ enabled: false });
  }

  // ---- server-side price (pricing.ts; quote shows the same on the Airport tab) ----

  const rates = FLEET_RATES[vehicle];
  let quote: AirportQuote | null;
  if (tab === "airport") {
    quote = await airportQuote(pickup, dropoff);
    if (quote === null) {
      return json({ error: "We could not find one of these addresses. Please check them or contact us." }, 400);
    }
  } else {
    quote = { pickup, dropoff };
  }
  let breakdown: FareBreakdown | null;
  try {
    breakdown = bookingFareBreakdown(tab, vehicle, route, hours, quote, babySeat, promoCode, childSeatCount, service, tripType, extraMinutes);
    if (breakdown === null) {
      return json({ error: "This vehicle requires a custom quote for this route. Please contact us." }, 422);
    }
  } catch (error) {
    if (error instanceof InvalidArgumentError) return json({ error: error.message }, 400);
    throw error;
  }
  const price = breakdown.totalPrice;
  const amountCents = phpRound(price * 100);

  // ---- build success / cancel URLs back to this site ----

  const base = baseUrl(request);

  const successParams = httpBuildQuery({
    service,
    vehicle: rates.name,
    pickup,
    dropoff,
    pickupExact,
    dropoffExact,
    name,
    phone,
    date,
    time,
    price,
    flight,
    passengers,
    luggage,
    luggageNotes,
    babySeat: babySeat ? "yes" : "",
    childSeatDetails,
    childSeatCount: babySeat ? childSeatCount : 0,
    promoCode,
  });

  const cancelParams = httpBuildQuery({
    payment_status: "cancelled",
    tab,
    service,
    pickup,
    dropoff,
    pickupExact,
    dropoffExact,
    date,
    time,
    route: tab === "intercity" ? route : "",
    hours: tab === "hourly" ? hours : "",
    tripType,
    extraMinutes: extraMinutes || "",
    vehicle,
    passengers,
    luggage,
    name,
    email,
    phone,
  });

  // ---- create the Checkout Session via Stripe's API ----

  const journey = pickup.includes("⇋") ? pickup.split(" ⇋ ").join(" to ") : `${pickup} to ${dropoff}`;

  const tripDetails = `${passengers} pax · ${luggage} bags` + (babySeat ? " · Baby/child seat requested" : "");
  const description = `${journey} · ${date} at ${time} · ${tripDetails}`;

  let invoiceDesc = description;
  if (breakdown.extraSurcharge > 0) {
    invoiceDesc += ` · ${breakdown.surcharge?.name} (+€${numberFormat(breakdown.extraSurcharge, 2)})`;
  }
  if (breakdown.childSeatTotal > 0) {
    invoiceDesc += ` · Child Seat (+€${numberFormat(breakdown.childSeatTotal, 2)})`;
  }
  const hasPromo = asciiLower(promoCode) === "welcome10";
  if (hasPromo) invoiceDesc += " · Promo WELCOME10 (-10%)";
  invoiceDesc += ` · Total: €${numberFormat(price, 2)}`;

  // Itemize Stripe line items: Base journey + Cross-Border Surcharge + Child Seat
  const lineItems: Record<string, string | number> = {};
  let liIdx = 0;
  const promoNote = hasPromo ? " (10% promo applied)" : "";

  // 1. Base Journey Line Item (includes extra time & vehicle-level promo if applied)
  const baseAmountCents = phpRound((breakdown.basePrice + (breakdown.extraTimeTotal ?? 0) - (breakdown.promoDiscount ?? 0)) * 100);
  lineItems[`line_items[${liIdx}][quantity]`] = 1;
  lineItems[`line_items[${liIdx}][price_data][currency]`] = "eur";
  lineItems[`line_items[${liIdx}][price_data][unit_amount]`] = Math.max(0, baseAmountCents);
  lineItems[`line_items[${liIdx}][price_data][product_data][name]`] = `${service} — ${rates.name}${promoNote}`;
  lineItems[`line_items[${liIdx}][price_data][product_data][description]`] = description;
  let allocatedCents = Math.max(0, baseAmountCents);
  liIdx++;

  // 2. Surcharge Line Item (if extra cross-border surcharge applies)
  if (breakdown.extraSurcharge > 0) {
    const surchargeCents = phpRound(breakdown.extraSurcharge * 100);
    lineItems[`line_items[${liIdx}][quantity]`] = 1;
    lineItems[`line_items[${liIdx}][price_data][currency]`] = "eur";
    lineItems[`line_items[${liIdx}][price_data][unit_amount]`] = surchargeCents;
    lineItems[`line_items[${liIdx}][price_data][product_data][name]`] = breakdown.surcharge?.name ?? "Cross-Border Surcharge";
    lineItems[`line_items[${liIdx}][price_data][product_data][description]`] =
      breakdown.surcharge?.details ?? "Highway toll, vignette & commercial border compliance";
    allocatedCents += surchargeCents;
    liIdx++;
  }

  // 3. Child Safety Seat Line Item (if requested)
  if (breakdown.childSeatTotal > 0) {
    const childCents = phpRound(breakdown.childSeatTotal * 100);
    lineItems[`line_items[${liIdx}][quantity]`] = 1;
    lineItems[`line_items[${liIdx}][price_data][currency]`] = "eur";
    lineItems[`line_items[${liIdx}][price_data][unit_amount]`] = childCents;
    lineItems[`line_items[${liIdx}][price_data][product_data][name]`] = `Child Safety Seat (${breakdown.childSeatCount}x)`;
    lineItems[`line_items[${liIdx}][price_data][product_data][description]`] = "ECE R44/04 certified safety seat";
    allocatedCents += childCents;
    liIdx++;
  }

  // Absorb any sub-cent rounding discrepancy into base line item
  if (allocatedCents !== amountCents && liIdx > 0) {
    lineItems["line_items[0][price_data][unit_amount]"] = (lineItems["line_items[0][price_data][unit_amount]"] as number) + (amountCents - allocatedCents);
  }

  const sessionParams: Record<string, string | number> = {
    mode: "payment",
    "payment_method_types[0]": "card",
    customer_email: email,
    success_url: `${base}/booking-success.html?${successParams}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/booking.html?${cancelParams}`,
    "invoice_creation[enabled]": "true",
    "invoice_creation[invoice_data][description]": invoiceDesc,
    "invoice_creation[invoice_data][footer]": "TourlyTransfer · Rennbahnweg 27/21, 1220 Wien · UID: ATU79435924",
    "invoice_creation[invoice_data][metadata][tab]": tab,
    "metadata[tab]": tab,
    "metadata[service]": service,
    "metadata[vehicle]": rates.name,
    "metadata[pickup]": pickup,
    "metadata[dropoff]": dropoff,
    "metadata[pickupExact]": pickupExact,
    "metadata[dropoffExact]": dropoffExact,
    "metadata[name]": name,
    "metadata[phone]": phone,
    "metadata[date]": date,
    "metadata[time]": time,
    "metadata[flight]": flight,
    "metadata[price]": String(price),
    "metadata[basePrice]": String(breakdown.basePrice),
    "metadata[surchargeName]": breakdown.surcharge?.name ?? "",
    "metadata[surchargeAmount]": String(breakdown.extraSurcharge),
    "metadata[childSeatTotal]": String(breakdown.childSeatTotal),
    "metadata[promoDiscount]": String(breakdown.promoDiscount),
    "metadata[route]": route,
    "metadata[hours]": String(hours),
    "metadata[email]": email,
    "metadata[passengers]": String(passengers),
    "metadata[luggage]": String(luggage),
    "metadata[luggageNotes]": luggageNotes,
    "metadata[babySeat]": babySeat ? "yes" : "no",
    "metadata[childSeatDetails]": childSeatDetails,
    "metadata[childSeatCount]": babySeat ? String(childSeatCount) : "0",
    "metadata[promoCode]": promoCode,
    "metadata[tripType]": tripType,
    "metadata[extraMinutes]": String(extraMinutes),
    "metadata[waterPreference]": waterPreference,
    ...lineItems,
  };

  let status = 0;
  let session: Record<string, unknown> | null = null;
  try {
    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${STRIPE_SECRET_KEY}:`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: httpBuildQuery(sessionParams, false),
      signal: AbortSignal.timeout(20000),
    });
    status = res.status;
    session = await res.json().catch(() => null);
  } catch {
    session = null;
  }

  if (status !== 200 || !session?.url) {
    const message = (session?.error as { message?: string } | undefined)?.message ?? "Could not start the payment — please try again or call us.";
    return json({ error: message }, 502);
  }

  await bookingStoreEvent(
    {
      type: "checkout_session_created",
      session_id: clean(session.id ?? "", 100),
      tab,
      service,
      vehicle: rates.name,
      pickup,
      dropoff,
      pickupExact,
      dropoffExact,
      name,
      phone,
      date,
      time,
      price,
      flight,
      passengers,
      luggage,
      luggageNotes,
      babySeat,
      childSeatDetails,
      childSeatCount: babySeat ? childSeatCount : 0,
      promoCode,
      email,
      source: "checkout_redirect",
    },
    request.headers.get("host") ?? "",
  );

  return json({ url: session.url });
}
