import { bookingSendNotification, bookingStoreEvent } from "../booking-common";
import { asciiLower, clean, clientIp, json, nowSeconds, numberFormat, phpEmpty, phpInt, readJsonBody, strtotime } from "../php";
import { FLEET_RATES, InvalidArgumentError, airportQuote, bookingFareBreakdown, canonicalBookingLocation, isSupportedDayTripRoute, isVehicleKey, normalizeRouteKey, type AirportQuote } from "../pricing";

function identicalLocations(tab: string, pickup: string, dropoff: string) {
  if (tab === "hourly" || pickup === "" || dropoff === "") return false;
  const normP = asciiLower(pickup.replace(/[^a-z0-9]/gi, "").trim());
  const normD = asciiLower(dropoff.replace(/[^a-z0-9]/gi, "").trim());
  return normP === normD;
}
const IDENTICAL_ERROR = "Pickup and drop-off locations cannot be identical. Please enter different locations.";

/** /payment/create-booking-request.php */
export async function POST(request: Request) {
  const input = await readJsonBody(request);

  const pickup = clean(input.pickup ?? "", 200);
  const dropoff = clean(input.dropoff ?? "", 200);
  const tab = clean(input.tab ?? "", 40);
  const vehicle = clean(input.vehicle ?? "", 40);
  const route = normalizeRouteKey(clean(input.route ?? "", 100));
  const hours = Math.max(2, Math.min(12, phpInt(input.hours ?? 3)));
  const tripType = (input.tripType ?? "oneway") === "return" ? "return" : "oneway";
  const extraMinutes = Math.max(0, Math.min(240, phpInt(input.extraMinutes ?? 0)));
  const babySeat = !phpEmpty(input.babySeat);
  const promoCode = clean(input.promoCode ?? "", 40);
  const passengers = Math.max(1, phpInt(input.passengers ?? 1));
  const luggage = Math.max(0, phpInt(input.luggage ?? 0));
  const childSeatCount = Math.max(1, Math.min(16, phpInt(input.childSeatCount ?? 1)));

  if (!isVehicleKey(vehicle) || !["airport", "intercity", "hourly"].includes(tab)) {
    return json({ error: "Invalid booking details" }, 400);
  }
  if (passengers > FLEET_RATES[vehicle].maxPassengers || luggage > FLEET_RATES[vehicle].maxLuggage) {
    return json({ error: "The selected vehicle does not have enough passenger or luggage capacity." }, 400);
  }
  if (!phpEmpty(input.babySeat) && childSeatCount > passengers) {
    return json({ error: "The number of child seats cannot exceed the passenger count." }, 400);
  }
  if (identicalLocations(tab, pickup, dropoff)) {
    return json({ error: IDENTICAL_ERROR }, 400);
  }
  if (tab === "airport" && (pickup === "" || dropoff === "")) {
    return json({ error: "Pickup and drop-off addresses are required." }, 400);
  }
  if (tab === "intercity" && !isSupportedDayTripRoute(pickup, route)) {
    return json({ requiresEnquiry: true, error: "This day trip needs a custom quote. Please send an enquiry instead of a priced booking request." }, 422);
  }
  if (tab === "hourly" && canonicalBookingLocation(pickup) === null) {
    return json({ requiresEnquiry: true, error: "A custom pickup needs a manual quote. Please send an enquiry." }, 422);
  }

  const event = {
    type: "booking_request",
    tab,
    service: clean(input.service ?? "Chauffeur Transfer", 100),
    vehicle,
    pickup,
    dropoff,
    pickupExact: clean(input.pickupExact ?? "", 200),
    dropoffExact: clean(input.dropoffExact ?? "", 200),
    name: clean(input.name ?? "", 100),
    phone: clean(input.phone ?? "", 50),
    email: clean(input.email ?? "", 200),
    date: clean(input.date ?? "", 20),
    time: clean(input.time ?? "", 20),
    price: clean(input.price ?? "", 20),
    flight: clean(input.flight ?? "", 40),
    passengers,
    luggage,
    luggageNotes: clean(input.luggageNotes ?? "", 200),
    babySeat: !phpEmpty(input.babySeat),
    childSeatDetails: clean(input.childSeatDetails ?? "", 200),
    childSeatCount: !phpEmpty(input.babySeat) ? childSeatCount : 0,
    tripType,
    extraMinutes,
    waterPreference: clean(input.waterPreference ?? "", 60),
    promoCode: clean(input.promoCode ?? "", 40),
    source: "booking_no_payment",
    ip: clean(clientIp(request), 80),
  };

  if (event.tab === "" || event.pickup === "" || event.date === "" || event.time === "") {
    return json({ error: "Missing booking details" }, 400);
  }

  const pickupTs = strtotime(`${event.date} ${event.time}`);
  if (pickupTs !== null && pickupTs < nowSeconds() + 12 * 3600 - 300) {
    return json({ error: "Bookings require at least 12 hours advance notice." }, 400);
  }

  let fareQuote: AirportQuote | null;
  if (tab === "airport") {
    fareQuote = await airportQuote(pickup, dropoff);
    if (fareQuote === null) {
      return json({ requiresEnquiry: true, error: "This route could not be verified for instant pricing. Please send an enquiry for a custom quote." }, 422);
    }
  } else {
    fareQuote = { pickup, dropoff };
  }
  try {
    const fare = bookingFareBreakdown(tab, vehicle, route, hours, fareQuote, babySeat, promoCode, childSeatCount, event.service, tripType, extraMinutes);
    if (fare === null) {
      return json({ requiresEnquiry: true, error: "This vehicle or route needs a custom quote. Please send an enquiry." }, 422);
    }
    event.price = numberFormat(fare.totalPrice, 2);
  } catch (error) {
    if (error instanceof InvalidArgumentError) return json({ error: error.message }, 400);
    throw error;
  }

  await bookingStoreEvent(event, request.headers.get("host") ?? "");
  await bookingSendNotification(event);

  return json({ ok: true });
}

/** Legacy /create-booking-request.php at the site root (older rules: no vehicle checks, 1–8 pax/bags). */
export async function LEGACY_POST(request: Request) {
  const input = await readJsonBody(request);

  const pickup = clean(input.pickup ?? "", 200);
  const dropoff = clean(input.dropoff ?? "", 200);
  const tab = clean(input.tab ?? "", 40);

  if (identicalLocations(tab, pickup, dropoff)) {
    return json({ error: IDENTICAL_ERROR }, 400);
  }

  const event = {
    type: "booking_request",
    tab,
    service: clean(input.service ?? "Chauffeur Transfer", 100),
    vehicle: clean(input.vehicle ?? "", 100),
    pickup,
    dropoff,
    pickupExact: clean(input.pickupExact ?? "", 200),
    dropoffExact: clean(input.dropoffExact ?? "", 200),
    name: clean(input.name ?? "", 100),
    phone: clean(input.phone ?? "", 50),
    email: clean(input.email ?? "", 200),
    date: clean(input.date ?? "", 20),
    time: clean(input.time ?? "", 20),
    price: clean(input.price ?? "", 20),
    flight: clean(input.flight ?? "", 40),
    passengers: Math.max(1, Math.min(8, phpInt(input.passengers ?? 1))),
    luggage: Math.max(0, Math.min(8, phpInt(input.luggage ?? 0))),
    luggageNotes: clean(input.luggageNotes ?? "", 200),
    babySeat: !phpEmpty(input.babySeat),
    childSeatDetails: clean(input.childSeatDetails ?? "", 200),
    source: "booking_no_payment",
    ip: clean(clientIp(request), 80),
  };

  if (event.tab === "" || event.pickup === "" || event.date === "" || event.time === "") {
    return json({ error: "Missing booking details" }, 400);
  }

  await bookingStoreEvent(event, request.headers.get("host") ?? "");
  await bookingSendNotification(event);

  return json({ ok: true });
}
