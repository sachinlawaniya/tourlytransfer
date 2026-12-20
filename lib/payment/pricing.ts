/*
  Server-side price rules. All values are EUR.
  100% synchronized with Vienna Day Trip (pricingEngine.js v2.0).
  Line-for-line port of payment/pricing.php.
*/
import fs from "node:fs";
import path from "node:path";
import { PAYMENT_LOG_DIR } from "./config";
import { asciiLower, md5, phpRound } from "./php";

export type VehicleKey = "sedan_business" | "eqe" | "sedan_first" | "eqs" | "van_business" | "sprinter_vip";
type CanonicalVehicle = "sedan_business" | "sedan_first" | "van_business" | "sprinter_vip";

export const FLEET_RATES: Record<VehicleKey, { name: string; base: number; perKm: number | null; perHour: number | null; maxPassengers: number; maxLuggage: number }> = {
  sedan_business: { name: "Business Sedan (E-Class)", base: 0, perKm: 1.9, perHour: 55.0, maxPassengers: 3, maxLuggage: 2 },
  eqe: { name: "Electric Business Sedan (EQE)", base: 0, perKm: 1.9, perHour: 55.0, maxPassengers: 3, maxLuggage: 2 },
  sedan_first: { name: "First Class Sedan (S-Class)", base: 0, perKm: 2.7, perHour: 85.0, maxPassengers: 3, maxLuggage: 2 },
  eqs: { name: "Electric First Class VIP (EQS)", base: 0, perKm: 2.7, perHour: 85.0, maxPassengers: 3, maxLuggage: 2 },
  van_business: { name: "VIP Executive Van (V-Class)", base: 0, perKm: 2.03, perHour: 65.0, maxPassengers: 7, maxLuggage: 7 },
  sprinter_vip: { name: "VIP Group Minibus (Sprinter)", base: 0, perKm: null, perHour: null, maxPassengers: 16, maxLuggage: 14 },
};

export function isVehicleKey(value: string): value is VehicleKey {
  return Object.prototype.hasOwnProperty.call(FLEET_RATES, value);
}

function canonicalVehicleKey(vehicle: VehicleKey): CanonicalVehicle {
  if (vehicle === "eqe") return "sedan_business";
  if (vehicle === "eqs") return "sedan_first";
  return vehicle;
}

const REVERSE_ROUTES: Record<string, string> = {
  innsbruck_vienna: "vienna_innsbruck",
  innsbruck_to_vienna: "vienna_innsbruck",
  budapest_vienna: "vienna_budapest",
  budapest_to_vienna: "vienna_budapest",
  prague_vienna: "vienna_prague",
  prague_to_vienna: "vienna_prague",
  bratislava_vienna: "vienna_bratislava",
  bratislava_to_vienna: "vienna_bratislava",
  munich_vienna: "vienna_munich",
  munich_to_vienna: "vienna_munich",
  graz_vienna: "vienna_graz",
  graz_to_vienna: "vienna_graz",
  mariazell_vienna: "vienna_mariazell",
  mariazell_to_vienna: "vienna_mariazell",
  mauthausen_vienna: "vienna_mauthausen",
  mauthausen_to_vienna: "vienna_mauthausen",
  sonnentherme_vienna: "vienna_sonnentherme",
  sonnentherme_to_vienna: "vienna_sonnentherme",
  salzburg_vienna: "vienna_salzburg",
  salzburg_to_vienna: "vienna_salzburg",
  hallstatt_vienna: "vienna_hallstatt",
  hallstatt_to_vienna: "vienna_hallstatt",
  linz_vienna: "vienna_linz",
  linz_to_vienna: "vienna_linz",
  zell_am_see_vienna: "vienna_zell_am_see",
  zell_am_see_to_vienna: "vienna_zell_am_see",
  kitzbuhel_vienna: "vienna_kitzbuhel",
  kitzbuhel_to_vienna: "vienna_kitzbuhel",
  semmering_vienna: "vienna_semmering",
  semmering_to_vienna: "vienna_semmering",
  wachau_vienna: "vienna_wachau",
  wachau_to_vienna: "vienna_wachau",
};

export function normalizeRouteKey(route: string): string {
  const key = asciiLower(route.trim());
  return REVERSE_ROUTES[key] ?? key;
}

export const ROUTE_KM: Record<string, number> = {
  vienna_salzburg: 300,
  vienna_hallstatt: 290,
  vienna_budapest: 245,
  vienna_prague: 330,
  vienna_bratislava: 80,
  vienna_graz: 200,
  vienna_innsbruck: 480,
  vienna_munich: 435,
  vienna_mariazell: 135,
  vienna_mauthausen: 165,
  vienna_sonnentherme: 105,
  vienna_linz: 185,
  vienna_zell_am_see: 395,
  vienna_kitzbuhel: 380,
  vienna_semmering: 100,
  vienna_wachau: 90,
  vienna_sightseeing: 25,
};

const CANONICAL_BOOKING_LOCATIONS = [
  "Vienna International Airport (VIE), Schwechat",
  "Vienna City Center (Innere Stadt / Stephansplatz)",
  "Hotel Sacher Vienna, Philharmoniker Str. 4",
  "Hotel Bristol, Kärntner Ring 1, Vienna",
  "Hotel Imperial, Kärntner Ring 16, Vienna",
  "The Ritz-Carlton, Schubertring 5-7, Vienna",
  "Palais Coburg, Coburgbastei 4, Vienna",
  "Vienna Central Station (Wien Hauptbahnhof)",
  "Vienna West Station (Westbahnhof)",
  "Schönbrunn Palace, Schloßstraße 47, Vienna",
  "Parndorf Designer Outlet, Austria",
  "Baden bei Wien, Austria",
  "Bratislava, Slovakia",
  "Budapest, Hungary",
  "Salzburg, Austria",
  "Hallstatt, Austria",
  "Prague, Czech Republic",
  "Graz, Austria",
  "Innsbruck, Austria",
  "Linz, Austria",
  "Munich, Germany",
];

const CANONICAL_LOCATION_COORDINATES: Record<string, Point> = {
  "vienna international airport (vie), schwechat": { lat: 48.1103, lon: 16.5697, country: "at" },
  "vienna city center (innere stadt / stephansplatz)": { lat: 48.2085, lon: 16.3731, country: "at" },
  "hotel sacher vienna, philharmoniker str. 4": { lat: 48.2038, lon: 16.3695, country: "at" },
  "hotel bristol, kärntner ring 1, vienna": { lat: 48.2029, lon: 16.3708, country: "at" },
  "hotel imperial, kärntner ring 16, vienna": { lat: 48.2017, lon: 16.3745, country: "at" },
  "the ritz-carlton, schubertring 5-7, vienna": { lat: 48.2027, lon: 16.3761, country: "at" },
  "palais coburg, coburgbastei 4, vienna": { lat: 48.2077, lon: 16.3792, country: "at" },
  "vienna central station (wien hauptbahnhof)": { lat: 48.1851, lon: 16.3764, country: "at" },
  "vienna west station (westbahnhof)": { lat: 48.1969, lon: 16.3373, country: "at" },
  "schönbrunn palace, schloßstraße 47, vienna": { lat: 48.1858, lon: 16.3128, country: "at" },
  "parndorf designer outlet, austria": { lat: 47.9839, lon: 16.8583, country: "at" },
  "baden bei wien, austria": { lat: 48.0069, lon: 16.2308, country: "at" },
  "bratislava, slovakia": { lat: 48.1486, lon: 17.1077, country: "sk" },
  "budapest, hungary": { lat: 47.4979, lon: 19.0402, country: "hu" },
  "salzburg, austria": { lat: 47.8095, lon: 13.055, country: "at" },
  "hallstatt, austria": { lat: 47.5622, lon: 13.6493, country: "at" },
  "prague, czech republic": { lat: 50.0755, lon: 14.4378, country: "cz" },
  "graz, austria": { lat: 47.0707, lon: 15.4395, country: "at" },
  "innsbruck, austria": { lat: 47.2692, lon: 11.4041, country: "at" },
  "linz, austria": { lat: 48.3069, lon: 14.2858, country: "at" },
  "munich, germany": { lat: 48.1351, lon: 11.582, country: "de" },
};

function normalizedBookingLocation(location: string): string {
  return asciiLower(location.trim().replace(/\s+/g, " "));
}

export function canonicalBookingLocation(location: string): string | null {
  const normalized = normalizedBookingLocation(location);
  return CANONICAL_BOOKING_LOCATIONS.find((canonical) => normalizedBookingLocation(canonical) === normalized) ?? null;
}

export function isSupportedDayTripRoute(pickup: string, route: string): boolean {
  const canonicalPickup = canonicalBookingLocation(pickup);
  const normalizedRoute = normalizeRouteKey(route);
  return canonicalPickup !== null && !isAirportText(canonicalPickup) && isViennaCityText(canonicalPickup) &&
    Object.prototype.hasOwnProperty.call(DAY_TRIP_PRICES, normalizedRoute);
}

export function hasRoute(route: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROUTE_KM, route);
}

const VIE_KM = 22; // fixed VIE <-> city centre route

type AirportDirection =
  | "city_to_airport" | "airport_to_city" | "city_point_to_point" | "airport_zone_1" | "airport_to_baden"
  | "airport_to_wiener_neustadt" | "airport_to_st_poelten_eisenstadt" | "airport_to_parndorf";

// Fixed airport and Vienna city point-to-point prices, in EUR (exact ViennaDayTrip table).
const AIRPORT_FIXED_PRICES: Record<CanonicalVehicle, Record<AirportDirection, number | null>> = {
  sedan_business: {
    city_to_airport: 60.0, airport_to_city: 65.0, city_point_to_point: 55.0,
    airport_zone_1: 65.0, airport_to_baden: 80.0, airport_to_wiener_neustadt: 95.0,
    airport_to_st_poelten_eisenstadt: 125.0, airport_to_parndorf: 95.0,
  },
  van_business: {
    city_to_airport: 74.0, airport_to_city: 79.0, city_point_to_point: 60.0,
    airport_zone_1: 79.0, airport_to_baden: 84.0, airport_to_wiener_neustadt: 99.0,
    airport_to_st_poelten_eisenstadt: 160.0, airport_to_parndorf: 99.0,
  },
  sprinter_vip: {
    city_to_airport: null, airport_to_city: null, city_point_to_point: null,
    airport_zone_1: null, airport_to_baden: null, airport_to_wiener_neustadt: null,
    airport_to_st_poelten_eisenstadt: null, airport_to_parndorf: null,
  },
  sedan_first: {
    city_to_airport: 90.0, airport_to_city: 95.0, city_point_to_point: 75.0,
    airport_zone_1: 95.0, airport_to_baden: 110.0, airport_to_wiener_neustadt: 125.0,
    airport_to_st_poelten_eisenstadt: 199.0, airport_to_parndorf: 125.0,
  },
};

// EUR/km for custom and non-local journeys.
const PER_KM_RATES: Record<CanonicalVehicle, number | null> = {
  sedan_business: 1.9,
  van_business: 2.03,
  sedan_first: 2.7,
  sprinter_vip: null,
};

// Private day-trip package base prices (exact ViennaDayTrip pricingEngine.js:
// V-Class = round(base * 1.07), S-Class/EQS = round(base * 1.35);
// cross-border fees (+€80 Hungary, +€15 CZ/SK) are added separately in breakdown).
const DAY_TRIP_PRICES: Record<string, Record<CanonicalVehicle, number | null>> = {
  vienna_hallstatt: { sedan_business: 595.0, van_business: 637.0, sedan_first: 803.0, sprinter_vip: null },
  vienna_salzburg: { sedan_business: 595.0, van_business: 637.0, sedan_first: 803.0, sprinter_vip: null },
  vienna_wachau: { sedan_business: 416.0, van_business: 445.0, sedan_first: 562.0, sprinter_vip: null },
  vienna_bratislava: { sedan_business: 208.0, van_business: 223.0, sedan_first: 281.0, sprinter_vip: null },
  vienna_budapest: { sedan_business: 495.0, van_business: 530.0, sedan_first: 668.0, sprinter_vip: null },
  vienna_prague: { sedan_business: 513.0, van_business: 549.0, sedan_first: 693.0, sprinter_vip: null },
  vienna_sightseeing: { sedan_business: 208.0, van_business: 223.0, sedan_first: 281.0, sprinter_vip: null },
};

const HOURLY_PACKAGES: Partial<Record<CanonicalVehicle, Record<number, number>>> = {
  sedan_business: { 2: 110.0, 3: 165.0, 4: 220.0, 5: 275.0, 6: 330.0, 8: 440.0, 10: 550.0, 12: 660.0 },
  van_business: { 2: 130.0, 3: 195.0, 4: 260.0, 5: 325.0, 6: 390.0, 8: 520.0, 10: 650.0, 12: 780.0 },
  sedan_first: { 2: 170.0, 3: 255.0, 4: 340.0, 5: 425.0, 6: 510.0, 8: 680.0, 10: 850.0, 12: 1020.0 },
};

// Surcharge definitions matching official rate sheet:
// - Hungary Cross-Border Surcharge: €80.00 (Matrica highway toll, vignette & border compliance)
// - Central Europe Cross-Border Fee: €15.00 (Slovakia, Czechia, Germany border crossings, highway vignettes included)
// - Child Safety Seat: €10.00 per seat
export const CHILD_SEAT_PRICE = 10.0;
const HUNGARY_SURCHARGE = 80.0;
const INTERNATIONAL_SURCHARGE = 15.0;

export type Surcharge = { type: string; amount: number; name: string; details: string; included: boolean };

// The PHP patterns with the /u flag read "\xc3\xb6" as the two code points U+00C3 U+00B6, while the
// patterns without /u match UTF-8 bytes. The two regex sets below keep exactly that behaviour.
const HUNGARY_TEXT = /\b(budapest|hungary|ungarn|magyarorsz|gyor|gy\u00c3\u00b6r|sopron|balaton|debrecen|szeged|pecs|p\u00c3\u00a9cs)\b/iu;
const CENTRAL_TEXT = [
  /\b(bratislava|slovakia|slowakei|slovensko|trnava|nitra|kosice)\b/iu,
  /\b(prague|prag|praha|czech|tschech|cesk|\u00c4\u008desk|brno|ostrava|krumlov|plzen)\b/iu,
  /\b(germany|deutschland|munich|m\u00c3\u00bcnchen|passau|nuremberg|n\u00c3\u00bcrnberg|frankfurt|berlin)\b/iu,
  /\b(switzerland|schweiz|suisse|zurich|z\u00c3\u00bcrich|geneva|basel)\b/iu,
  /\b(slovenia|slowenien|slovenija|ljubljana|maribor|bled)\b/iu,
  /\b(croatia|kroatien|hrvatska|zagreb|split|dubrovnik|rijeka|pula|zadar)\b/iu,
  /\b(italy|italien|italia|venice|venezia|trieste|udine|bolzano|bozen|milan|milano)\b/iu,
];
const COUNTRY_NAMES: [RegExp, string][] = [
  [/(bratislava|slovakia|slowakei|slovensko)/i, "Slovakia"],
  [/(prague|prag|praha|czech|tschech|cesk|česk|brno|krumlov)/i, "Czechia"],
  [/(germany|deutschland|munich|münchen)/i, "Germany"],
  [/(switzerland|schweiz|zurich|zürich)/i, "Switzerland"],
  [/(slovenia|slowenien|ljubljana)/i, "Slovenia"],
  [/(croatia|kroatien|zagreb)/i, "Croatia"],
  [/(italy|italien|venice|venezia)/i, "Italy"],
];

function detectCrossBorderSurcharge(pickup: string, dropoff: string, route = ""): Surcharge | null {
  const text = asciiLower(`${pickup} ${dropoff} ${route}`.trim());

  // Hungary cross-border: €80.00
  if (route.includes("budapest") || route.includes("hungary") || HUNGARY_TEXT.test(text)) {
    return {
      type: "hungary",
      amount: HUNGARY_SURCHARGE,
      name: "Hungary Cross-Border Surcharge",
      details: "Covers Hungarian national electronic highway toll (Matrica), border compliance & vignette",
      included: false,
    };
  }

  // Central Europe cross-border: €15.00 (Slovakia, Czechia, Germany, Switzerland, Italy, Slovenia, Croatia)
  if (
    ["prague", "bratislava", "czech", "slovakia", "germany", "munich", "switzerland", "croatia"].some((k) => route.includes(k)) ||
    CENTRAL_TEXT.some((re) => re.test(text))
  ) {
    const country = COUNTRY_NAMES.find(([re]) => re.test(text))?.[1] ?? "Central Europe";
    return {
      type: "international",
      amount: INTERNATIONAL_SURCHARGE,
      name: "Central Europe Cross-Border Fee",
      details: `Applies to ${country} border crossing (highway vignettes included)`,
      included: false,
    };
  }

  return null;
}

export type AirportQuote = {
  local?: boolean;
  direction?: string;
  km?: number;
  minutes?: number;
  pickup?: string;
  dropoff?: string;
  surcharge?: Surcharge | null;
};

export function getRouteSurchargeInfo(tab: string, route: string, airportQuote: AirportQuote | null = null): Surcharge | null {
  if (tab === "intercity") {
    route = normalizeRouteKey(route);
    if (route === "vienna_budapest") {
      return {
        type: "hungary",
        amount: HUNGARY_SURCHARGE,
        name: "Hungary Cross-Border Fee",
        details: "Mandatory highway vignette, border transit permit & Hungarian road taxes",
        included: false,
      };
    }
    if (route === "vienna_prague" || route === "vienna_bratislava") {
      const country = route === "vienna_prague" ? "Czechia" : "Slovakia";
      const vignette = route === "vienna_prague" ? "Czech highway vignette" : "Slovak highway vignette";
      return {
        type: "international",
        amount: INTERNATIONAL_SURCHARGE,
        name: "Central Europe Cross-Border Fee",
        details: `Applies to ${country} border crossing (${vignette} included)`,
        included: false,
      };
    }
    return detectCrossBorderSurcharge("", "", route);
  } else if (tab === "airport" && airportQuote && Object.keys(airportQuote).length > 0) {
    if (airportQuote.surcharge) return airportQuote.surcharge;
    return detectCrossBorderSurcharge(airportQuote.pickup ?? "", airportQuote.dropoff ?? "");
  }
  return null;
}

const VIE_AIRPORT_LAT = 48.1103;
const VIE_AIRPORT_LON = 16.5697;

type Point = { lat: number; lon: number; country?: string };

const KNOWN_LOCATIONS: Record<string, Point> = {
  // Vienna & Airport
  "vienna international airport": { lat: 48.1103, lon: 16.5697, country: "at" },
  "vienna airport": { lat: 48.1103, lon: 16.5697, country: "at" },
  vie: { lat: 48.1103, lon: 16.5697, country: "at" },
  "flughafen wien": { lat: 48.1103, lon: 16.5697, country: "at" },
  "vienna city centre": { lat: 48.2082, lon: 16.3738, country: "at" },
  "vienna city center": { lat: 48.2082, lon: 16.3738, country: "at" },
  vienna: { lat: 48.2082, lon: 16.3738, country: "at" },
  wien: { lat: 48.2082, lon: 16.3738, country: "at" },
  "wien mitte": { lat: 48.2065, lon: 16.3852, country: "at" },
  "wien hauptbahnhof": { lat: 48.1851, lon: 16.3764, country: "at" },
  stephansplatz: { lat: 48.2085, lon: 16.3731, country: "at" },
  "schönbrunn": { lat: 48.1858, lon: 16.3128, country: "at" },
  schoenbrunn: { lat: 48.1858, lon: 16.3128, country: "at" },

  // Austria destinations
  salzburg: { lat: 47.8095, lon: 13.055, country: "at" },
  hallstatt: { lat: 47.5622, lon: 13.6493, country: "at" },
  graz: { lat: 47.0707, lon: 15.4395, country: "at" },
  linz: { lat: 48.3069, lon: 14.2858, country: "at" },
  innsbruck: { lat: 47.2692, lon: 11.4041, country: "at" },
  klagenfurt: { lat: 46.6247, lon: 14.3053, country: "at" },
  villach: { lat: 46.6111, lon: 13.8558, country: "at" },
  baden: { lat: 48.0069, lon: 16.2308, country: "at" },
  "wiener neustadt": { lat: 47.8132, lon: 16.2443, country: "at" },
  "st poelten": { lat: 48.2044, lon: 15.6229, country: "at" },
  "st. pölten": { lat: 48.2044, lon: 15.6229, country: "at" },
  eisenstadt: { lat: 47.8457, lon: 16.5233, country: "at" },
  parndorf: { lat: 47.9839, lon: 16.8583, country: "at" },
  "zell am see": { lat: 47.3235, lon: 12.7969, country: "at" },
  mariazell: { lat: 47.7736, lon: 15.3186, country: "at" },
  mauthausen: { lat: 48.2411, lon: 14.5161, country: "at" },
  sonnentherme: { lat: 47.5003, lon: 16.5978, country: "at" },
  lutzmannsburg: { lat: 47.5003, lon: 16.5978, country: "at" },
  melk: { lat: 48.2274, lon: 15.3324, country: "at" },
  wachau: { lat: 48.3962, lon: 15.5204, country: "at" },
  duernstein: { lat: 48.3962, lon: 15.5204, country: "at" },
  "dürnstein": { lat: 48.3962, lon: 15.5204, country: "at" },
  krems: { lat: 48.4092, lon: 15.6142, country: "at" },

  // Hungary destinations (HU Surcharge: €80.00)
  budapest: { lat: 47.4979, lon: 19.0402, country: "hu" },
  "budapest, hungary": { lat: 47.4979, lon: 19.0402, country: "hu" },
  gyor: { lat: 47.6875, lon: 17.6504, country: "hu" },
  "győr": { lat: 47.6875, lon: 17.6504, country: "hu" },
  "győr, hungary": { lat: 47.6875, lon: 17.6504, country: "hu" },
  sopron: { lat: 47.6859, lon: 16.5905, country: "hu" },
  "sopron, hungary": { lat: 47.6859, lon: 16.5905, country: "hu" },
  balaton: { lat: 46.9069, lon: 18.0559, country: "hu" },
  siofok: { lat: 46.9069, lon: 18.0559, country: "hu" },
  debrecen: { lat: 47.5316, lon: 21.6273, country: "hu" },
  szeged: { lat: 46.253, lon: 20.1414, country: "hu" },
  pecs: { lat: 46.0727, lon: 18.2323, country: "hu" },
  "pécs": { lat: 46.0727, lon: 18.2323, country: "hu" },

  // Slovakia destinations (Central Europe Fee: €14.95)
  bratislava: { lat: 48.1486, lon: 17.1077, country: "sk" },
  "bratislava, slovakia": { lat: 48.1486, lon: 17.1077, country: "sk" },
  trnava: { lat: 48.3774, lon: 17.5872, country: "sk" },
  nitra: { lat: 48.3061, lon: 18.0764, country: "sk" },
  kosice: { lat: 48.7164, lon: 21.2611, country: "sk" },

  // Czechia destinations (Central Europe Fee: €14.95)
  prague: { lat: 50.0755, lon: 14.4378, country: "cz" },
  "prague, czechia": { lat: 50.0755, lon: 14.4378, country: "cz" },
  "prague, czech republic": { lat: 50.0755, lon: 14.4378, country: "cz" },
  brno: { lat: 49.1951, lon: 16.6068, country: "cz" },
  "cesky krumlov": { lat: 48.8127, lon: 14.3175, country: "cz" },
  "český krumlov": { lat: 48.8127, lon: 14.3175, country: "cz" },
  ostrava: { lat: 49.8209, lon: 18.2625, country: "cz" },
  plzen: { lat: 49.7384, lon: 13.3736, country: "cz" },
  pilsen: { lat: 49.7384, lon: 13.3736, country: "cz" },

  // Germany destinations (Central Europe Fee: €14.95)
  munich: { lat: 48.1351, lon: 11.582, country: "de" },
  "munich, germany": { lat: 48.1351, lon: 11.582, country: "de" },
  "münchen": { lat: 48.1351, lon: 11.582, country: "de" },
  passau: { lat: 48.5667, lon: 13.4319, country: "de" },
  nuremberg: { lat: 49.4521, lon: 11.0767, country: "de" },
  "nürnberg": { lat: 49.4521, lon: 11.0767, country: "de" },
  frankfurt: { lat: 50.1109, lon: 8.6821, country: "de" },
  berlin: { lat: 52.52, lon: 13.405, country: "de" },

  // Slovenia destinations (Central Europe Fee: €14.95)
  ljubljana: { lat: 46.0569, lon: 14.5058, country: "si" },
  maribor: { lat: 46.5547, lon: 15.6459, country: "si" },
  bled: { lat: 46.3683, lon: 14.1146, country: "si" },

  // Italy destinations (Central Europe Fee: €14.95)
  venice: { lat: 45.4408, lon: 12.3155, country: "it" },
  venezia: { lat: 45.4408, lon: 12.3155, country: "it" },
  trieste: { lat: 45.6495, lon: 13.7768, country: "it" },
  udine: { lat: 46.0711, lon: 13.2346, country: "it" },
  bolzano: { lat: 46.4983, lon: 11.3548, country: "it" },
  bozen: { lat: 46.4983, lon: 11.3548, country: "it" },
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Lookups are cached for a week so the quote shown on the booking page and
// the later checkout always see the same coordinates and driving distance.
async function pricingCache<T>(key: string, compute: () => Promise<T | null>): Promise<T | null> {
  const dir = path.join(PAYMENT_LOG_DIR, "cache");
  const file = path.join(dir, md5(key) + ".json");
  try {
    const stat = fs.statSync(file);
    if (stat.mtimeMs > Date.now() - 7 * 86400 * 1000) return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    // not cached yet
  }
  const value = await compute();
  if (value !== null) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value));
  }
  return value;
}

async function httpGetJson(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "TourlyTransfer/1.0 (booking@tourlytransfer.com)", "Accept-Language": "en,de" },
      signal: AbortSignal.timeout(8000),
    });
    return res.status === 200 ? await res.json() : null;
  } catch {
    return null;
  }
}

// Coordinates for an address: exact known place names first, then OpenStreetMap.
// Same query rules as geocodeAddress() in app.js.
async function geocodeNominatim(query: string): Promise<Point | null> {
  const key = asciiLower(query.replace(/\s+/g, " ").trim());
  const canonical = CANONICAL_LOCATION_COORDINATES[key];
  if (canonical) return canonical;
  if (Object.prototype.hasOwnProperty.call(KNOWN_LOCATIONS, key)) return KNOWN_LOCATIONS[key];

  return pricingCache<Point>("geo:" + key, async () => {
    let q = query.trim();
    const parts = q.split(",").map((part) => part.trim());
    if (parts.length > 1 && !/\d/u.test(parts[0]) && /\d/u.test(parts[1])) q = parts.slice(1).join(", ");
    if (!/austria|österreich|vienna|wien|salzburg|budapest|prague|prag|bratislava|graz|linz|germany|deutschland|hungary|czech|italy|italien|italia|switzerland|schweiz|croatia|hrvatska|slovenia|slovenija/iu.test(q)) {
      q += ", Austria";
    }
    const params = new URLSearchParams({ q, format: "json", limit: "1", countrycodes: "at,de,hu,cz,sk,it,si,ch,hr", addressdetails: "1" });
    const results = (await httpGetJson("https://nominatim.openstreetmap.org/search?" + params.toString())) as
      | { lat?: string; lon?: string; address?: { country_code?: string } }[]
      | null;
    const first = Array.isArray(results) ? results[0] : undefined;
    if (first?.lat && first?.lon) {
      return { lat: parseFloat(first.lat), lon: parseFloat(first.lon), country: asciiLower(first.address?.country_code ?? "at") };
    }
    return null;
  });
}

// A payable distance is only returned when the driving router verifies it.
async function roadRoute(from: Point, to: Point): Promise<{ km: number; minutes: number } | null> {
  const coords = `${from.lon.toFixed(5)},${from.lat.toFixed(5)};${to.lon.toFixed(5)},${to.lat.toFixed(5)}`;
  const route = await pricingCache<{ km: number; minutes: number }>("route:" + coords, async () => {
    const data = (await httpGetJson(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`)) as
      | { routes?: { distance: number; duration: number }[] }
      | null;
    const r = data?.routes?.[0];
    return r && r.distance > 0
      ? { km: Math.max(1, phpRound(r.distance / 1000)), minutes: Math.max(1, phpRound(r.duration / 60)) }
      : null;
  });
  return route;
}

function isAirportText(s: string): boolean {
  return /airport|flughafen|\bvie\b/i.test(s);
}

function airportFixedRoute(address: string): AirportDirection | null {
  const rules: [string, AirportDirection][] = [
    ["baden", "airport_to_baden"],
    ["wiener neustadt", "airport_to_wiener_neustadt"],
    ["st polten", "airport_to_st_poelten_eisenstadt"],
    ["st poelten", "airport_to_st_poelten_eisenstadt"],
    ["sankt polten", "airport_to_st_poelten_eisenstadt"],
    ["eisenstadt", "airport_to_st_poelten_eisenstadt"],
  ];
  // iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE')
  const converted = address.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x00-\x7f]/g, "");
  const normalized = asciiLower(converted || address);
  for (const [needle, route] of rules) {
    if (normalized.includes(needle)) return route;
  }
  return null;
}

function isViennaCityText(address: string): boolean {
  return /\b(1[0-2]\d{2}|vienna|wien|stephansplatz|sch[oö]nbrunn|belvedere|prater|westbahnhof|hauptbahnhof|wien\s*mitte|karlsplatz|innere\s*stadt|leopoldstadt|landstra[sß]e|wieden|margareten|mariahilf|neubau|josefstadt|alsergrund|favoriten|simmering|meidling|hietzing|penzing|rudolfsheim|ottakring|hernals|w[aä]hring|d[oö]bling|brigittenau|floridsdorf|donaustadt|liesing)\b/iu.test(address);
}

function airportDistanceZoneDirection(km: number): AirportDirection | null {
  if (km <= 20) return "airport_zone_1";
  if (km <= 35) return "airport_to_baden";
  if (km <= 50) return "airport_to_wiener_neustadt";
  if (km <= 65) return "airport_to_st_poelten_eisenstadt";
  return null;
}

const HUNGARY_FEE: Surcharge = {
  type: "hungary",
  amount: HUNGARY_SURCHARGE,
  name: "Hungary Cross-Border Fee",
  details: "Mandatory highway vignette, border transit permit & Hungarian road taxes",
  included: false,
};
const CENTRAL_COUNTRY_NAMES: Record<string, string> = {
  cz: "Czechia", sk: "Slovakia", de: "Germany", si: "Slovenia", it: "Italy", ch: "Switzerland", hr: "Croatia",
};
function centralFee(code: string): Surcharge {
  return {
    type: "international",
    amount: INTERNATIONAL_SURCHARGE,
    name: "Central Europe Cross-Border Fee",
    details: `Applies to ${CENTRAL_COUNTRY_NAMES[code] ?? "Central Europe"} border crossing (highway vignettes included)`,
    included: false,
  };
}

// Airport tab journey: { local, direction, km, minutes }, or null when an address can't be
// found for a journey that must be priced per km.
export async function airportQuote(pickup: string, dropoff: string): Promise<AirportQuote | null> {
  const airport: Point = { lat: VIE_AIRPORT_LAT, lon: VIE_AIRPORT_LON };
  const pickupIsAirport = isAirportText(pickup);
  let crossSurcharge = detectCrossBorderSurcharge(pickup, dropoff);

  if (pickupIsAirport !== isAirportText(dropoff)) {
    const direction = pickupIsAirport ? "airport_to_city" : "city_to_airport";
    const cityAddress = pickupIsAirport ? dropoff : pickup;
    const namedRoute = canonicalBookingLocation(cityAddress) !== null ? airportFixedRoute(cityAddress) : null;
    if (namedRoute !== null) {
      return { local: true, direction: namedRoute, km: VIE_KM, minutes: 30, pickup, dropoff, surcharge: null };
    }
    const point = await geocodeNominatim(cityAddress);
    if (point !== null) {
      const country = asciiLower(String(point.country ?? "at"));
      if (crossSurcharge === null && country !== "" && country !== "at") {
        if (country === "hu") crossSurcharge = { ...HUNGARY_FEE };
        else if (country in CENTRAL_COUNTRY_NAMES) crossSurcharge = centralFee(country);
      }

      const route = pickupIsAirport ? await roadRoute(airport, point) : await roadRoute(point, airport);
      if (route === null) return null;
      const cityCenter = { lat: 48.2082, lon: 16.3738 };
      if (country === "at" && crossSurcharge === null) {
        if (haversineKm(cityCenter.lat, cityCenter.lon, point.lat, point.lon) <= 13) {
          return { local: true, direction, km: VIE_KM, minutes: 25, pickup, dropoff, surcharge: null };
        }
        const zoneDir = airportDistanceZoneDirection(Math.trunc(route.km));
        if (zoneDir !== null) {
          return { local: true, direction: zoneDir, km: Math.trunc(route.km), minutes: Math.trunc(route.minutes), pickup, dropoff, surcharge: null };
        }
      }

      return { local: false, direction, pickup, dropoff, surcharge: crossSurcharge, ...route };
    }

    return null;
  }

  const from = await geocodeNominatim(pickup);
  const to = await geocodeNominatim(dropoff);
  if (from === null || to === null) return null;
  const route = await roadRoute(from, to);
  if (route === null) return null;
  if (crossSurcharge === null) {
    const codes = [asciiLower(String(from.country ?? "")), asciiLower(String(to.country ?? ""))].filter(Boolean);
    if (codes.includes("hu")) crossSurcharge = { ...HUNGARY_FEE };
    else {
      const cc = codes.find((c) => c in CENTRAL_COUNTRY_NAMES);
      if (cc) crossSurcharge = centralFee(cc);
    }
  }
  const cityCenter = { lat: 48.2082, lon: 16.3738 };
  if (
    crossSurcharge === null &&
    asciiLower(String(from.country ?? "at")) === "at" &&
    asciiLower(String(to.country ?? "at")) === "at" &&
    haversineKm(cityCenter.lat, cityCenter.lon, from.lat, from.lon) <= 13 &&
    haversineKm(cityCenter.lat, cityCenter.lon, to.lat, to.lon) <= 13
  ) {
    if (route.km <= 25) {
      return { local: true, direction: "city_point_to_point", pickup, dropoff, surcharge: null, ...route };
    }
  }
  return { local: false, direction: "", pickup, dropoff, surcharge: crossSurcharge, ...route };
}

export class InvalidArgumentError extends Error {}

export type FareBreakdown = {
  vehicle: string;
  basePrice: number;
  extraTimeTotal: number;
  surcharge: Surcharge | null;
  extraSurcharge: number;
  childSeatPrice: number;
  childSeatCount: number;
  childSeatTotal: number;
  promoCode: string;
  promoDiscount: number;
  totalPrice: number;
};

// Detailed fare breakdown itemizing base fare, cross-border surcharge, child seats, promo discounts, and total.
export function bookingFareBreakdown(
  tab: string,
  vehicle: VehicleKey,
  route: string,
  hours: number,
  quote: AirportQuote | null,
  babySeat = false,
  promoCode = "",
  childSeatCount = 1,
  _service = "",
  tripType = "oneway",
  extraMinutes = 0,
): FareBreakdown | null {
  const canonVehicle = canonicalVehicleKey(vehicle);
  let surcharge: Surcharge | null = null;
  let basePrice = 0.0;

  if (tab === "hourly") {
    if (!HOURLY_PACKAGES[canonVehicle] || FLEET_RATES[canonVehicle].perHour === null) return null;
    if (hours < 2 || hours > 12) throw new InvalidArgumentError("Hourly bookings must be between 2 and 12 hours.");
    basePrice = hours * (FLEET_RATES[canonVehicle].perHour as number);
    surcharge = null;
  } else if (tab === "intercity") {
    route = normalizeRouteKey(route);
    if (Object.prototype.hasOwnProperty.call(DAY_TRIP_PRICES, route)) {
      const dayTripFare = DAY_TRIP_PRICES[route][canonVehicle] ?? null;
      if (dayTripFare === null) return null;
      basePrice = dayTripFare;
      surcharge = getRouteSurchargeInfo("intercity", route);
      if (surcharge !== null) surcharge.included = false;
    } else {
      const perKm = PER_KM_RATES[canonVehicle];
      if (perKm === null || !hasRoute(route)) return null;
      const oneWayPrice = phpRound(ROUTE_KM[route] * perKm, 2);
      basePrice = tripType === "return" ? phpRound(oneWayPrice * 2, 2) : oneWayPrice;
      surcharge = detectCrossBorderSurcharge("", "", route);
      if (surcharge !== null) surcharge.included = false;
    }
  } else if (quote?.local) {
    const direction = (quote.direction ?? "") as AirportDirection;
    const prices = AIRPORT_FIXED_PRICES[canonVehicle];
    const outbound = prices[direction];
    if (outbound === undefined || outbound === null) return null;
    if (tripType === "return") {
      const returnDir: AirportDirection =
        direction === "airport_to_city" ? "city_to_airport" : direction === "city_to_airport" ? "airport_to_city" : direction;
      const inbound = prices[returnDir] ?? outbound;
      basePrice = outbound + inbound;
    } else {
      basePrice = outbound;
    }
    surcharge = getRouteSurchargeInfo("airport", "", quote);
    if (surcharge !== null) surcharge = { ...surcharge, included: false };
  } else {
    const perKm = PER_KM_RATES[canonVehicle];
    if (quote === null || perKm === null) return null;
    const kmPrice = (quote.km ?? 0) * perKm;
    const oneWayPrice = kmPrice > 0 ? phpRound(kmPrice, 2) : AIRPORT_FIXED_PRICES[canonVehicle].airport_to_city ?? 65.0;
    basePrice = tripType === "return" ? phpRound(oneWayPrice * 2, 2) : oneWayPrice;

    surcharge = quote.surcharge ?? detectCrossBorderSurcharge(quote.pickup ?? "", quote.dropoff ?? "");
    if (surcharge !== null) surcharge = { ...surcharge, included: false };
  }

  const extraMins = Math.max(0, Math.min(240, extraMinutes));
  let extraTimeTotal = 0.0;
  const perHour = FLEET_RATES[canonVehicle].perHour;
  if (extraMins > 0 && perHour !== null && perHour > 0) {
    extraTimeTotal = phpRound((extraMins / 60.0) * perHour, 2);
  }

  basePrice = phpRound(basePrice, 2);
  const extraSurcharge = surcharge !== null && !surcharge.included ? surcharge.amount : 0.0;
  childSeatCount = Math.max(1, Math.min(16, childSeatCount));
  const childSeatTotal = babySeat ? phpRound(CHILD_SEAT_PRICE * childSeatCount, 2) : 0.0;

  const vehiclePlusExtra = phpRound(basePrice + extraTimeTotal, 2);
  const subtotal = phpRound(vehiclePlusExtra + extraSurcharge + childSeatTotal, 2);

  let promoDiscount = 0.0;
  const normalizedPromo = asciiLower(promoCode.trim());
  if (normalizedPromo !== "") {
    if (normalizedPromo !== "welcome10") throw new InvalidArgumentError("Invalid promotional code.");
    promoDiscount = phpRound(vehiclePlusExtra * 0.1, 2);
  }

  const totalPrice = phpRound(Math.max(35.0, subtotal - promoDiscount), 2);

  return {
    vehicle,
    basePrice,
    extraTimeTotal,
    surcharge,
    extraSurcharge,
    childSeatPrice: CHILD_SEAT_PRICE,
    childSeatCount: babySeat ? childSeatCount : 0,
    childSeatTotal,
    promoCode: normalizedPromo,
    promoDiscount,
    totalPrice,
  };
}
