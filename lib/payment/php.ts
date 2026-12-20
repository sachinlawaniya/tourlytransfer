// Small helpers that reproduce the PHP built-ins the original payment scripts relied on,
// so the ported logic behaves the same for the same input.
import crypto from "node:crypto";

export type Json = Record<string, unknown>;

/** PHP (int) cast. */
export function phpInt(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.trunc(value) : 0;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string") {
    const n = parseFloat(value.trim());
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
  return 0;
}

/** PHP floatval(). */
export function phpFloat(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string") {
    const n = parseFloat(value.trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/** PHP empty(). */
export function phpEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === false ||
    value === 0 ||
    value === "" ||
    value === "0" ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** PHP string cast of a scalar request value. */
export function phpString(value: unknown): string {
  if (value === undefined || value === null || value === false) return "";
  if (value === true) return "1";
  if (typeof value === "object") return "Array";
  return String(value);
}

/** PHP round(): half away from zero. */
export function phpRound(value: number, precision = 0): number {
  const sign = value < 0 ? -1 : 1;
  const rounded = Number(`${Math.round(Number(`${Math.abs(value)}e${precision}`))}e-${precision}`);
  return sign * rounded;
}

/** PHP number_format($n, $decimals). */
export function numberFormat(value: number, decimals = 2): string {
  const [int, frac] = phpRound(value, decimals).toFixed(decimals).split(".");
  const neg = int.startsWith("-");
  const digits = neg ? int.slice(1) : int;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + grouped + (decimals > 0 ? `.${frac}` : "");
}

/** PHP strtolower() (ASCII only). */
export function asciiLower(value: string): string {
  return value.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

/** substr(trim((string)$value), 0, $max) */
export function clean(value: unknown, max = 200): string {
  return phpString(value).trim().slice(0, max);
}

export function md5(value: string): string {
  return crypto.createHash("md5").update(value).digest("hex");
}

/** http_build_query(array_filter($params)) — falsy values are dropped first. */
export function httpBuildQuery(params: Record<string, unknown>, filterFalsy = true): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (filterFalsy && phpEmpty(value)) continue;
    if (value === undefined || value === null) continue;
    search.append(key, value === true ? "1" : value === false ? "0" : String(value));
  }
  return search.toString();
}

/** gmdate('c') */
export function gmdateC(date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "+00:00");
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** date('Y-m-d H:i:s') in the server's local timezone. */
export function localDateTime(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** strtotime("$date $time") for the formats the booking forms send; null where PHP returns false. */
export function strtotime(value: string): number | null {
  const m = value.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?$/i);
  if (m) {
    let hours = m[4] ? Number(m[4]) : 0;
    const meridiem = m[7]?.toLowerCase().replace(/\./g, "");
    if (meridiem === "pm" && hours < 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hours, m[5] ? Number(m[5]) : 0, m[6] ? Number(m[6]) : 0);
    return Number.isNaN(d.getTime()) ? null : Math.floor(d.getTime() / 1000);
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 1000);
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** filter_var($email, FILTER_VALIDATE_EMAIL) — practical equivalent. */
export function isValidEmail(email: string): boolean {
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(email)
    && !email.includes("..")
    && email.length <= 320;
}

/** json_decode(file_get_contents('php://input'), true) ?: [] */
export async function readJsonBody(request: Request): Promise<Json> {
  try {
    const parsed = JSON.parse(await request.text());
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function json(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": contentType } });
}

/** The 405 every POST-only PHP endpoint returned. */
export function postOnly(): Response {
  return json({ error: "POST only" }, 405);
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? request.headers.get("x-real-ip") ?? "";
}

/** booking_base_url(): scheme + host of the current request. */
export function baseUrl(request: Request): string {
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "localhost";
  return `${proto}://${host}`;
}
