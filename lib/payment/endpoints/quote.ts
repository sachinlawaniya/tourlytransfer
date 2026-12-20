/*
  Booking quote for airport, city-to-city and hourly journeys. The same
  server-side rules are used by create-checkout-session.
*/
import { clean, json, phpEmpty, phpInt, readJsonBody } from "../php";
import {
  CHILD_SEAT_PRICE,
  FLEET_RATES,
  InvalidArgumentError,
  ROUTE_KM,
  airportQuote,
  bookingFareBreakdown,
  canonicalBookingLocation,
  getRouteSurchargeInfo,
  isSupportedDayTripRoute,
  normalizeRouteKey,
  type AirportQuote,
  type FareBreakdown,
  type Surcharge,
  type VehicleKey,
} from "../pricing";

export async function POST(request: Request) {
  const input = await readJsonBody(request);
  const tab = typeof input.tab === "string" ? input.tab : input.tab === undefined || input.tab === null ? "airport" : "";
  const pickup = clean(input.pickup ?? "");
  const dropoff = clean(input.dropoff ?? "");

  if (!["airport", "intercity", "hourly"].includes(tab)) {
    return json({ error: "Invalid booking type" }, 400);
  }

  const route = normalizeRouteKey(clean(input.route ?? ""));
  const service = clean(input.service ?? "");
  const hours = Math.max(2, Math.min(12, phpInt(input.hours ?? 3)));
  const tripType = (input.tripType ?? "oneway") === "return" ? "return" : "oneway";
  const extraMinutes = Math.max(0, Math.min(240, phpInt(input.extraMinutes ?? 0)));
  const babySeat = !phpEmpty(input.babySeat);
  const childSeatCount = Math.max(1, Math.min(16, phpInt(input.childSeatCount ?? 1)));
  const promoCode = clean(input.promoCode ?? "", 40);
  let quote: AirportQuote | null = null;
  let distance = 0;
  let duration = 0;

  if (tab === "airport") {
    if (pickup === "" || dropoff === "") return json({ error: "Missing pickup or drop-off" }, 400);
    const normalizedPickup = pickup.replace(/[^a-z0-9]/gi, "").toLowerCase();
    const normalizedDropoff = dropoff.replace(/[^a-z0-9]/gi, "").toLowerCase();
    if (normalizedPickup === normalizedDropoff) return json({ error: "Pickup and drop-off locations must be different" }, 400);
    quote = await airportQuote(pickup, dropoff);
    if (quote === null) {
      return json({ error: "We could not verify a driving route for these addresses. Check the addresses and try again." }, 422);
    }
    distance = quote.km ?? 0;
    duration = quote.minutes ?? 0;
  } else if (tab === "intercity") {
    if (!isSupportedDayTripRoute(pickup, route)) {
      return json({ requiresEnquiry: true, error: "This route needs a custom quote. Please send an enquiry for manual pricing." }, 422);
    }
    distance = ROUTE_KM[route];
  } else {
    const canonicalPickup = canonicalBookingLocation(pickup);
    if (canonicalPickup === null) {
      return json({ requiresEnquiry: true, error: "A custom pickup needs a manual quote. Please send an enquiry." }, 422);
    }
    // Use the same canonical place name at quote and checkout time.
    quote = { pickup: canonicalPickup, dropoff };
    distance = 20 * hours;
    duration = 60 * hours;
  }

  const basePrices: Record<string, number | null> = {};
  const prices: Record<string, number | null> = {};
  const breakdowns: Record<string, FareBreakdown> = {};
  let surcharge: Surcharge | null = null;

  try {
    for (const vehicle of Object.keys(FLEET_RATES) as VehicleKey[]) {
      const bd = bookingFareBreakdown(tab, vehicle, route, hours, quote, babySeat, promoCode, childSeatCount, service, tripType, extraMinutes);
      if (bd !== null) {
        basePrices[vehicle] = bd.basePrice;
        prices[vehicle] = bd.totalPrice;
        breakdowns[vehicle] = bd;
        if (surcharge === null && bd.surcharge) surcharge = bd.surcharge;
      } else {
        basePrices[vehicle] = null;
        prices[vehicle] = null;
      }
    }
  } catch (error) {
    if (error instanceof InvalidArgumentError) return json({ error: error.message }, 400);
    throw error;
  }

  if (surcharge === null) surcharge = getRouteSurchargeInfo(tab, route, quote);

  return json({
    distance,
    duration,
    isLocal: quote?.local ?? false,
    basePrices,
    prices,
    breakdowns: Object.keys(breakdowns).length ? breakdowns : [],
    surcharge,
    childSeatPrice: CHILD_SEAT_PRICE,
  });
}
