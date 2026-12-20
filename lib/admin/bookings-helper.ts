/**
 * TourlyTransfer Bookings Data Engine (admin/includes/bookings_helper.php)
 * Reads and normalizes booking records from Hostinger MariaDB with file fallback
 */
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import type { AdminContext } from "./context";
import { adminDb, named } from "./db";
import { PAYMENT_LOG_DIR, readJsonFile, writeFileSafe } from "./paths";
import { asciiLower, jsonEncode, md5, phpDate, phpEmpty, phpFloat } from "./php";

export type Booking = {
  id: string;
  session_id: string;
  name: string;
  email: string;
  phone: string;
  service: string;
  tab: string;
  vehicle: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  price: number;
  flight: string;
  passengers: string;
  luggage: string;
  luggageNotes: string;
  babySeat: boolean;
  childSeatDetails: string;
  status: string;
  admin_notes: string;
  source: string;
  recorded_at: string;
  raw: Record<string, unknown>;
};

/** PHP's `$a ?: $b` */
const or = <T,>(value: unknown, fallback: T) => (phpEmpty(value) ? fallback : (value as T));
/** PHP's `$a ?? $b` */
const nn = <T,>(value: unknown, fallback: T) => (value === undefined || value === null ? fallback : (value as T));

function readLines(file: string): string[] {
  try {
    return fs.readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l !== "");
  } catch {
    return [];
  }
}

export async function getAllBookings(ctx: AdminContext): Promise<Booking[]> {
  // 1. Try fetching from Hostinger MariaDB
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `bookings` ORDER BY `recorded_at` DESC");
      if (rows.length) {
        return rows.map((r) => {
          let raw: unknown = [];
          if (!phpEmpty(r.raw_json)) {
            try {
              raw = JSON.parse(r.raw_json);
            } catch {
              raw = null;
            }
          }
          return {
            id: String(r.id),
            session_id: nn(r.session_id, ""),
            name: or(r.name, "Guest Passenger"),
            email: or(r.email, ""),
            phone: or(r.phone, ""),
            service: or(r.service, "Airport Transfer"),
            tab: or(r.tab, ""),
            vehicle: or(r.vehicle, "Mercedes-Benz E-Class"),
            pickup: or(r.pickup, "Vienna"),
            dropoff: or(r.dropoff, "Destination"),
            date: or(r.date, ""),
            time: or(r.time, ""),
            price: phpFloat(nn(r.price, 0)),
            flight: or(r.flight, ""),
            passengers: or(r.passengers, "1-2"),
            luggage: or(r.luggage, "1-2"),
            luggageNotes: or(r.luggage_notes, ""),
            babySeat: !phpEmpty(r.baby_seat),
            childSeatDetails: or(r.child_seat_details, ""),
            status: or(r.status, "NEW"),
            admin_notes: or(r.admin_notes, ""),
            source: or(r.source, ""),
            recorded_at: r.recorded_at,
            raw: raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {},
          };
        });
      }
    } catch (error) {
      console.error(`[Bookings Helper] DB query error: ${(error as Error).message}`);
    }
  }

  // 2. Fallback: Parse payment/logs/bookings.log
  const logFile = path.join(PAYMENT_LOG_DIR, "bookings.log");
  const notifiedFile = path.join(PAYMENT_LOG_DIR, "notified-sessions.log");
  const metaFile = path.join(PAYMENT_LOG_DIR, "booking-meta.json");

  const notifiedSessions = new Set<string>();
  for (const line of readLines(notifiedFile)) {
    const s = line.trim();
    if (s !== "") notifiedSessions.add(s);
  }

  let metaOverrides: Record<string, { status?: string; notes?: string }> = {};
  const decodedMeta = readJsonFile<unknown>(metaFile);
  if (decodedMeta && typeof decodedMeta === "object") metaOverrides = decodedMeta as typeof metaOverrides;

  const bookings: Booking[] = [];
  readLines(logFile).forEach((line, idx) => {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(line);
    } catch {
      return;
    }
    if (!data || typeof data !== "object") return;

    const sessionId = String(nn(data.session_id, ""));
    const id = sessionId !== "" ? sessionId : "BK-" + md5(line + idx).slice(0, 10);

    const isPaid = sessionId !== "" && notifiedSessions.has(sessionId);
    const type = nn<unknown>(data.type, "");
    const source = String(nn(data.source, ""));

    let status: string;
    if (isPaid) status = "PAID";
    else if (type === "checkout_session_created" || source === "checkout_redirect") status = "PENDING";
    else status = "NEW";

    let adminNotes = "";
    if (Object.hasOwn(metaOverrides, id) && metaOverrides[id] !== null) {
      if (!phpEmpty(metaOverrides[id].status)) status = String(metaOverrides[id].status);
      adminNotes = nn(metaOverrides[id].notes, "");
    }

    const priceNum = phpFloat(nn(data.price, 0));
    const service = nn(data.service, nn<unknown>(data.tab, "") === "airport" ? "Airport Transfer" : "City-to-City");

    bookings.push({
      id,
      session_id: sessionId,
      name: nn(data.name, "Guest Passenger"),
      email: nn(data.email, ""),
      phone: nn(data.phone, ""),
      service,
      tab: nn(data.tab, ""),
      vehicle: nn(data.vehicle, "Mercedes-Benz E-Class"),
      pickup: nn(data.pickupExact, nn(data.pickup, "Vienna")),
      dropoff: nn(data.dropoffExact, nn(data.dropoff, "Destination")),
      date: nn(data.date, ""),
      time: nn(data.time, ""),
      price: priceNum,
      flight: nn(data.flight, ""),
      passengers: nn(data.passengers, "1-2"),
      luggage: nn(data.luggage, "1-2"),
      luggageNotes: nn(data.luggageNotes, ""),
      babySeat: !phpEmpty(data.babySeat),
      childSeatDetails: nn(data.childSeatDetails, ""),
      status,
      admin_notes: adminNotes,
      source,
      recorded_at: nn(data.recorded_at, phpDate("c")),
      raw: data,
    });
  });

  bookings.sort((a, b) => (String(b.recorded_at) < String(a.recorded_at) ? -1 : String(b.recorded_at) > String(a.recorded_at) ? 1 : 0));
  return bookings;
}

export async function updateBookingStatus(ctx: AdminContext, id: string, status: string, adminNotes = ""): Promise<boolean> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      await pdo.execute(
        `
                UPDATE \`bookings\` 
                SET \`status\` = :status, \`admin_notes\` = :notes, \`updated_at\` = NOW() 
                WHERE \`id\` = :id OR \`session_id\` = :id
            `,
        named({ ":status": status, ":notes": adminNotes, ":id": id }),
      );
    } catch (error) {
      console.error(`[Bookings Helper] DB update error: ${(error as Error).message}`);
    }
  }

  const metaFile = path.join(PAYMENT_LOG_DIR, "booking-meta.json");
  let meta: Record<string, unknown> = {};
  const decoded = readJsonFile<unknown>(metaFile);
  if (decoded && typeof decoded === "object" && Object.keys(decoded).length) meta = decoded as Record<string, unknown>;
  meta[id] = { status, notes: adminNotes, updated_at: phpDate("c") };
  writeFileSafe(metaFile, jsonEncode(meta, { pretty: true, unescapedUnicode: true }));
  return true;
}

export type BookingStats = {
  total_count: number;
  total_revenue: number;
  airport_count: number;
  intercity_count: number;
  paid_count: number;
  recent_bookings: Booking[];
};

export async function getBookingStats(ctx: AdminContext): Promise<BookingStats> {
  const bookings = await getAllBookings(ctx);
  let totalRevenue = 0;
  let airportCount = 0;
  let intercityCount = 0;
  let paidCount = 0;

  for (const b of bookings) {
    totalRevenue += b.price;
    if (b.status === "PAID") paidCount++;
    const svcLower = asciiLower(`${b.service} ${b.tab}`);
    if (svcLower.includes("airport")) airportCount++;
    else intercityCount++;
  }

  return {
    total_count: bookings.length,
    total_revenue: totalRevenue,
    airport_count: airportCount,
    intercity_count: intercityCount,
    paid_count: paidCount,
    recent_bookings: bookings.slice(0, 6),
  };
}
