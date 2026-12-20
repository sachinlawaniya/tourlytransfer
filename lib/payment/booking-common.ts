import fs from "node:fs";
import path from "node:path";
import { BOOKING_NOTIFY_EMAIL, PAYMENT_LOG_DIR } from "./config";
import { getDbConnection } from "./db";
import { sendMail } from "./mail";
import { gmdateC, isValidEmail, md5, phpEmpty, phpFloat, phpString, type Json } from "./php";

export async function bookingStoreEvent(event: Json, requestHost = "") {
  fs.mkdirSync(PAYMENT_LOG_DIR, { recursive: true });
  const record: Json = { ...event, recorded_at: gmdateC() };
  fs.appendFileSync(path.join(PAYMENT_LOG_DIR, "bookings.log"), JSON.stringify(record) + "\n");

  const db = await getDbConnection(requestHost);
  if (!db) return;
  try {
    const sessionId = phpString(record.session_id ?? "");
    const id = sessionId !== "" ? sessionId : "BK-" + md5(JSON.stringify(record)).slice(0, 10);
    const service = record.service ?? (record.tab === "airport" ? "Airport Transfer" : "City-to-City");
    await db.execute(
      `INSERT INTO \`bookings\` (
        \`id\`, \`session_id\`, \`name\`, \`email\`, \`phone\`, \`service\`, \`tab\`, \`vehicle\`,
        \`pickup\`, \`dropoff\`, \`date\`, \`time\`, \`price\`, \`flight\`, \`passengers\`,
        \`luggage\`, \`luggage_notes\`, \`baby_seat\`, \`child_seat_details\`, \`status\`,
        \`source\`, \`raw_json\`, \`recorded_at\`
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE \`price\` = VALUES(\`price\`), \`status\` = VALUES(\`status\`)`,
      [
        id,
        sessionId,
        record.name ?? "Guest Passenger",
        record.email ?? null,
        record.phone ?? null,
        service,
        record.tab ?? null,
        record.vehicle ?? "Mercedes-Benz E-Class",
        record.pickupExact ?? record.pickup ?? "Vienna",
        record.dropoffExact ?? record.dropoff ?? "Destination",
        record.date ?? null,
        record.time ?? null,
        phpFloat(record.price ?? 0),
        record.flight ?? null,
        record.passengers ?? "1-2",
        record.luggage ?? "1-2",
        record.luggageNotes ?? null,
        phpEmpty(record.babySeat) ? 0 : 1,
        record.childSeatDetails ?? null,
        sessionId !== "" ? "PENDING" : "NEW",
        record.source ?? null,
        JSON.stringify(record),
      ].map((v) => (v === undefined ? null : v)) as (string | number | null)[],
    );
  } catch (error) {
    console.error(`[Booking Common] DB store error: ${(error as Error).message}`);
  } finally {
    await db.end().catch(() => {});
  }
}

export async function bookingSendNotification(event: Json) {
  const to = BOOKING_NOTIFY_EMAIL;
  if (to === "") return;
  await sendMail({
    to,
    subject: "[TourlyTransfer] " + phpString(event.type ?? "booking_event"),
    text: "A booking event was recorded.\n\n" + JSON.stringify(event, null, 4),
  });
}

function notifiedLogPath() {
  return path.join(PAYMENT_LOG_DIR, "notified-sessions.log");
}

function bookingConfirmationAlreadySent(sessionId: string) {
  const file = notifiedLogPath();
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, "utf8").split("\n").includes(sessionId);
}

async function bookingMarkConfirmationSent(sessionId: string, requestHost: string) {
  fs.mkdirSync(PAYMENT_LOG_DIR, { recursive: true });
  fs.appendFileSync(notifiedLogPath(), sessionId + "\n");

  if (!sessionId) return;
  const db = await getDbConnection(requestHost);
  if (!db) return;
  try {
    await db.execute(
      "UPDATE `bookings` SET `status` = 'PAID', `updated_at` = NOW() WHERE `session_id` = ? OR `id` = ?",
      [sessionId, sessionId],
    );
  } catch (error) {
    console.error(`[Booking Confirmation] DB status update error: ${(error as Error).message}`);
  } finally {
    await db.end().catch(() => {});
  }
}

export type ConfirmationDetails = Record<
  | "service" | "vehicle" | "pickup" | "dropoff" | "pickupExact" | "dropoffExact" | "name" | "phone" | "date"
  | "time" | "price" | "flight" | "passengers" | "luggage" | "luggageNotes" | "babySeat" | "childSeatDetails" | "email",
  string
>;

/** Builds the confirmation details from Stripe Checkout Session metadata (verify.php / webhook.php). */
export function confirmationDetailsFromSession(session: Json): ConfirmationDetails {
  const metadata = (session.metadata ?? {}) as Record<string, string>;
  const customer = (session.customer_details ?? {}) as Record<string, string>;
  return {
    service: metadata.service ?? "Chauffeur Transfer",
    vehicle: metadata.vehicle ?? "",
    pickup: metadata.pickup ?? "",
    dropoff: metadata.dropoff ?? "",
    pickupExact: metadata.pickupExact ?? "",
    dropoffExact: metadata.dropoffExact ?? "",
    name: metadata.name ?? "",
    phone: metadata.phone ?? "",
    date: metadata.date ?? "",
    time: metadata.time ?? "",
    price: metadata.price ?? "",
    flight: metadata.flight ?? "",
    passengers: metadata.passengers ?? "",
    luggage: metadata.luggage ?? "",
    luggageNotes: metadata.luggageNotes ?? "",
    babySeat: metadata.babySeat ?? "",
    childSeatDetails: metadata.childSeatDetails ?? "",
    email: metadata.email ?? customer.email ?? "",
  };
}

export async function bookingSendConfirmationEmails(details: ConfirmationDetails, sessionId: string, requestHost = "") {
  if (sessionId && bookingConfirmationAlreadySent(sessionId)) return;

  const businessTo = BOOKING_NOTIFY_EMAIL;
  const customerTo = details.email ?? "";

  const journey = `${details.pickup ?? ""} → ${details.dropoff ?? ""}`;
  const when = `${details.date ?? ""} ${details.time ?? ""}`.trim();

  const summary =
    `Service: ${details.service}\n` +
    `Vehicle: ${details.vehicle}\n` +
    (!phpEmpty(details.name) ? `Lead Passenger: ${details.name}\n` : "") +
    (!phpEmpty(details.phone) ? `Phone: ${details.phone}\n` : "") +
    `Journey: ${journey}\n` +
    (!phpEmpty(details.pickupExact) ? `Exact Pickup Address: ${details.pickupExact}\n` : "") +
    (!phpEmpty(details.dropoffExact) ? `Exact Drop-off Address: ${details.dropoffExact}\n` : "") +
    `Date/time: ${when}\n` +
    `Price: €${details.price}\n` +
    (!phpEmpty(details.flight) ? `Flight: ${details.flight}\n` : "") +
    (!phpEmpty(details.passengers) ? `Passengers: ${details.passengers}\n` : "") +
    (details.luggage !== undefined && details.luggage !== "" ? `Luggage: ${details.luggage}\n` : "") +
    (!phpEmpty(details.luggageNotes) ? `Luggage Details: ${details.luggageNotes}\n` : "") +
    (!phpEmpty(details.babySeat) && details.babySeat !== "no"
      ? "Baby/Child Seat: Requested" + (!phpEmpty(details.childSeatDetails) ? ` (${details.childSeatDetails})` : "") + "\n"
      : "");

  if (customerTo && isValidEmail(customerTo)) {
    await sendMail({
      to: customerTo,
      subject: "Your TourlyTransfer booking is confirmed",
      text:
        "Thank you — your payment was received and your booking is confirmed.\n\n" +
        summary +
        "\nA member of our team will be in touch if anything needs confirming before pickup.\n\n" +
        "TourlyTransfer\nbooking@tourlytransfer.com\n+43 676 6663733",
    });
  }

  if (businessTo) {
    await sendMail({
      to: businessTo,
      subject: "[TourlyTransfer] New paid booking",
      text: "A new booking was paid and confirmed.\n\n" + summary + `Customer email: ${customerTo}\n` + `Stripe session: ${sessionId}\n`,
    });
  }

  if (sessionId) await bookingMarkConfirmationSent(sessionId, requestHost);
}
