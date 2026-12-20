/**
 * TourlyTransfer - Customer Enquiry Submission API
 * Handles quote requests and bespoke inquiries from sightseeing and transfer forms.
 * Persists to MariaDB database and admin/data/enquiries.json, and triggers notification.
 */
import fs from "node:fs";
import path from "node:path";
import { ADMIN_DATA_DIR, PAYMENT_LOG_DIR } from "../config";
import { getDbConnection } from "../db";
import { sendMail } from "../mail";
import { localDateTime, numberFormat, phpFloat, phpInt, phpString, type Json } from "../php";

const HEADERS = { "Content-Type": "application/json; charset=UTF-8", "X-Content-Type-Options": "nosniff" };

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
}

export function methodNotAllowed() {
  return respond({ error: "Method Not Allowed. POST required." }, 405);
}

function enqClean(value: unknown, max = 300) {
  return phpString(value).trim().slice(0, max);
}

/** Supports both JSON input and standard form POST. */
async function readInput(request: Request): Promise<Json> {
  const raw = await request.text();
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch {
    // not JSON
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await new Response(raw, { headers: { "content-type": contentType } }).formData();
    return Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

const VEHICLE_MAP: Record<string, string> = {
  sedan_business: "Mercedes-Benz E-Class (Executive Sedan)",
  sedan_first: "Mercedes-Benz S-Class (First Class Sedan)",
  van_business: "Mercedes-Benz V-Class (VIP Van 7 Pax)",
  mercedes_e: "Mercedes-Benz E-Class",
  mercedes_s: "Mercedes-Benz S-Class",
  mercedes_v: "Mercedes-Benz V-Class",
};

export async function POST(request: Request) {
  const input = await readInput(request);
  const host = request.headers.get("host") ?? "";

  const name = enqClean(input.name ?? "", 120);
  const email = enqClean(input.email ?? "", 150);
  const phone = enqClean(input.phone ?? "", 60);
  const service = enqClean(input.service ?? "Vienna Sightseeing Tour", 100);
  let route = enqClean(input.route ?? "", 500);
  let date = enqClean(input.date ?? "", 30);
  let time = enqClean(input.time ?? "", 20);
  let vehicle = enqClean(input.vehicle ?? "Mercedes-Benz E-Class", 100);
  const pax = Math.max(1, Math.min(16, phpInt(input.pax ?? 1)));
  const price = phpFloat(input.price ?? input.quote_amount ?? 0);
  const notes = enqClean(input.notes ?? input.message ?? "", 1000);
  const tab = enqClean(input.tab ?? "hourly", 40);

  if (name === "" || (email === "" && phone === "")) {
    return respond({ success: false, error: "Please provide your name and at least an email address or phone number." }, 400);
  }

  if (date === "") date = "To be confirmed";
  if (time === "") time = "To be confirmed";

  if (Object.prototype.hasOwnProperty.call(VEHICLE_MAP, vehicle)) vehicle = VEHICLE_MAP[vehicle];

  if (route === "") {
    const message = enqClean(input.message ?? "", 1000);
    if (message !== "") {
      route = message;
    } else {
      const pickup = enqClean(input.pickup ?? "Vienna City Center", 200);
      const dropoff = enqClean(input.dropoff ?? "Panoramic Sightseeing", 200);
      const hours = enqClean(input.hours ?? "4", 20);
      if (tab === "hourly") route = `Pickup: ${pickup} ➔ Sights: ${dropoff} (${hours}h Tour)`;
      else if (tab === "airport") route = `Airport Transfer: ${pickup} ➔ ${dropoff}`;
      else route = `Intercity Transfer: ${pickup} ➔ ${dropoff}`;
    }
  }

  // 1. Manage JSON Data File
  fs.mkdirSync(ADMIN_DATA_DIR, { recursive: true });
  const dataPath = path.join(ADMIN_DATA_DIR, "enquiries.json");

  let enquiries: Json[] = [];
  try {
    const decoded = JSON.parse(fs.readFileSync(dataPath, "utf8"));
    if (Array.isArray(decoded)) enquiries = decoded;
  } catch {
    // no cache yet
  }

  // Determine next ID and Reference sequence from both the JSON cache and database.
  let maxNum = 0;
  let maxRef = 900;
  const track = (item: Json) => {
    const m = phpString(item.id ?? "").match(/ENQ-\d+-(\d+)/i);
    if (m && Number(m[1]) > maxNum) maxNum = Number(m[1]);
    const m2 = phpString(item.reference ?? "").match(/#TT-ENQ-(\d+)/i);
    if (m2 && Number(m2[1]) > maxRef) maxRef = Number(m2[1]);
  };
  enquiries.forEach(track);

  const db = await getDbConnection(host);
  try {
    if (db) {
      try {
        const [rows] = await db.query("SELECT `id`, `reference` FROM `enquiries`");
        (rows as Json[]).forEach(track);
      } catch (error) {
        console.error(`[Enquiry ID Sequence] DB query error: ${(error as Error).message}`);
      }
    }

    const nextNum = Math.max(maxNum + 1, enquiries.length + 1);
    const nextRef = maxRef + 1;

    const now = new Date();
    const enqId = `ENQ-${now.getFullYear()}-${String(nextNum).padStart(3, "0")}`;
    const refCode = `#TT-ENQ-${nextRef}`;
    const createdAt = localDateTime(now);

    const newRecord = {
      id: enqId,
      reference: refCode,
      name,
      email,
      phone,
      service,
      route,
      date,
      time,
      pax,
      vehicle,
      status: "NEW",
      quote_amount: price,
      notes,
      created_at: createdAt,
    };

    // 2. Persist to MariaDB Database (Hostinger or Local)
    if (db) {
      try {
        await db.query(`
          CREATE TABLE IF NOT EXISTS \`enquiries\` (
            \`id\` VARCHAR(64) PRIMARY KEY,
            \`reference\` VARCHAR(32) NOT NULL,
            \`name\` VARCHAR(150) NOT NULL,
            \`email\` VARCHAR(150) NOT NULL,
            \`phone\` VARCHAR(60) NOT NULL,
            \`service\` VARCHAR(100) NOT NULL,
            \`route\` TEXT NOT NULL,
            \`date\` VARCHAR(30) NOT NULL,
            \`time\` VARCHAR(20) NOT NULL,
            \`pax\` INT DEFAULT 1,
            \`vehicle\` VARCHAR(100) NOT NULL,
            \`status\` VARCHAR(30) DEFAULT 'NEW',
            \`quote_amount\` DECIMAL(10,2) DEFAULT 0.00,
            \`notes\` TEXT NULL,
            \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
            \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX \`idx_ref\` (\`reference\`),
            INDEX \`idx_status\` (\`status\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        await db.execute(
          `INSERT INTO \`enquiries\` (
            \`id\`, \`reference\`, \`name\`, \`email\`, \`phone\`, \`service\`, \`route\`,
            \`date\`, \`time\`, \`pax\`, \`vehicle\`, \`status\`, \`quote_amount\`, \`notes\`, \`created_at\`
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [enqId, refCode, name, email, phone, service, route, date, time, pax, vehicle, "NEW", price, notes, createdAt],
        );
      } catch (error) {
        console.error(`[Enquiry DB Insert] ${(error as Error).message}`);
        return respond({ success: false, error: "Your enquiry could not be saved. Please try again or contact us directly." }, 500);
      }
    }

    // Keep the JSON cache in sync after a successful database insert or when DB is unavailable.
    enquiries.unshift(newRecord);
    try {
      fs.writeFileSync(dataPath, JSON.stringify(enquiries, null, 4));
    } catch {
      console.error("[Enquiry JSON Cache] Could not write enquiries.json");
    }

    // 3. Log Event
    try {
      fs.mkdirSync(PAYMENT_LOG_DIR, { recursive: true });
      fs.appendFileSync(path.join(PAYMENT_LOG_DIR, "enquiries.log"), JSON.stringify(newRecord) + "\n");
    } catch {
      // logging is best-effort
    }

    // 4. Send Email Notification to TourlyTransfer Dispatch
    const notifyEmail = process.env.BOOKING_NOTIFY_EMAIL || "booking@tourlytransfer.com";
    await sendMail({
      to: notifyEmail,
      from: "TourlyTransfer Concierge <concierge@tourlytransfer.com>",
      replyTo: email,
      subject: `[TourlyTransfer Enquiry] ${refCode} - ${name} (${service})`,
      text:
        "New VIP Sightseeing / Chauffeur Enquiry Received\n" +
        "====================================================\n\n" +
        `Reference:      ${refCode}\n` +
        `Client Name:    ${name}\n` +
        `Email:          ${email}\n` +
        `Phone:          ${phone}\n` +
        `Service:        ${service}\n` +
        `Vehicle:        ${vehicle}\n` +
        `Route / Sights: ${route}\n` +
        `Date:           ${date}\n` +
        `Time:           ${time}\n` +
        `Passengers:     ${pax} Guests\n` +
        `Est. Quote:     €${numberFormat(price, 2)}\n` +
        `Special Notes:  ${notes}\n` +
        `Submitted At:   ${createdAt}\n\n` +
        "View in Admin Portal: https://tourlytransfer.com/admin/enquiries.php\n",
    });

    // Build pre-filled WhatsApp link
    const waText = `Hello TourlyTransfer, I just submitted enquiry ${refCode} for ${service} on ${date} at ${time} (${vehicle}). Could you confirm availability and fixed pricing?`;
    const rawUrlEncoded = encodeURIComponent(waText).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
    const waUrl = "https://wa.me/436766663733?text=" + rawUrlEncoded;

    return respond({
      ok: true,
      success: true,
      id: enqId,
      reference: refCode,
      name,
      service,
      vehicle,
      quote_amount: price,
      date,
      time,
      whatsapp_url: waUrl,
      message: `Your sightseeing tour enquiry (${refCode}) has been received. Our concierge will contact you with a guaranteed quote shortly.`,
    });
  } finally {
    await db?.end().catch(() => {});
  }
}
