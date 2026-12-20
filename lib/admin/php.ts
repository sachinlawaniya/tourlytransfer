// PHP built-ins used by the admin panel templates, reproduced so the rendered output and stored data match.
import crypto from "node:crypto";
import bcrypt from "bcryptjs";

export * from "../payment/php";

/** e(): htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8') */
export function e(value: unknown): string {
  if (value === undefined || value === null || value === false) return "";
  return String(value === true ? "1" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** htmlspecialchars($s) with PHP 8.1+ defaults (ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401). */
export function htmlspecialchars(value: unknown): string {
  return e(value).replace(/&apos;/g, "&#039;");
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", rsquo: "\u2019", lsquo: "\u2018",
  rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", copy: "\u00a9",
  reg: "\u00ae", trade: "\u2122", euro: "\u20ac", middot: "\u00b7", rarr: "\u2192", larr: "\u2190",
  harr: "\u2194", times: "\u00d7", bull: "\u2022", laquo: "\u00ab", raquo: "\u00bb", deg: "\u00b0",
  auml: "\u00e4", ouml: "\u00f6", uuml: "\u00fc", Auml: "\u00c4", Ouml: "\u00d6", Uuml: "\u00dc", szlig: "\u00df",
  eacute: "\u00e9", egrave: "\u00e8", agrave: "\u00e0", ccedil: "\u00e7", check: "\u2713", nearr: "\u2197",
  rsaquo: "\u203a", lsaquo: "\u2039", sect: "\u00a7", para: "\u00b6", frac12: "\u00bd", plusmn: "\u00b1",
};

/** html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8') for the entities the site uses. */
export function htmlEntityDecode(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[body] ?? match;
  });
}

/** strip_tags() */
export function stripTags(value: string): string {
  return value.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?[a-zA-Z!?][^>]*>/g, "");
}

/** urlencode() */
export function urlencode(value: unknown): string {
  return encodeURIComponent(String(value ?? ""))
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+");
}

/** rawurlencode() */
export function rawurlencode(value: unknown): string {
  return encodeURIComponent(String(value ?? "")).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** ucfirst() / ucwords() (ASCII, like PHP). */
export function ucfirst(value: string): string {
  return value ? value[0].replace(/[a-z]/, (c) => c.toUpperCase()) + value.slice(1) : value;
}
export function ucwords(value: string): string {
  return value.replace(/(^|[ \t\r\n\f\v])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase());
}

/** strlen() counts bytes. */
export function strlen(value: string): number {
  return Buffer.byteLength(value, "utf8");
}

/** bin2hex(random_bytes($n)) */
export function randomHex(bytes: number): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/** uniqid() */
export function uniqid(prefix = ""): string {
  const micro = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Number(process.hrtime.bigint() % 1000n)));
  const sec = micro / 1000000n;
  const usec = micro % 1000000n;
  return prefix + sec.toString(16).padStart(8, "0") + usec.toString(16).padStart(5, "0");
}

/** hash_equals() */
export function hashEquals(known: string, user: string): boolean {
  const a = Buffer.from(known);
  const b = Buffer.from(user);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** password_hash($p, PASSWORD_DEFAULT): bcrypt cost 10 with PHP's $2y$ prefix. */
export function passwordHash(password: string): string {
  return bcrypt.hashSync(password, 10).replace(/^\$2[ab]\$/, "$2y$");
}

/** password_verify() */
export function passwordVerify(password: string, hash: string): boolean {
  if (!/^\$2[aby]\$\d\d\$/.test(hash)) return false;
  try {
    return bcrypt.compareSync(password, hash);
  } catch {
    return false;
  }
}

/** json_encode($v, JSON_PRETTY_PRINT | ...) — PHP pretty-prints with 4 spaces and escapes "/" unless UNESCAPED_SLASHES. */
export function jsonEncode(value: unknown, { pretty = false, unescapedSlashes = false, unescapedUnicode = false } = {}): string {
  let out = JSON.stringify(value, null, pretty ? 4 : undefined) ?? "null";
  if (!unescapedUnicode) out = out.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  if (!unescapedSlashes) out = out.replace(/\//g, "\\/");
  return out;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, "0");

function offsetString(date: Date, colon: boolean): string {
  const off = -date.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  return `${sign}${pad(Math.floor(Math.abs(off) / 60))}${colon ? ":" : ""}${pad(Math.abs(off) % 60)}`;
}

/** PHP date($format, $timestamp) in the server's timezone (set TZ to match the PHP host, which defaults to UTC). */
export function phpDate(format: string, timestamp?: number | null): string {
  const d = timestamp === undefined || timestamp === null ? new Date() : new Date(timestamp * 1000);
  let out = "";
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch === "\\") {
      out += format[++i] ?? "";
      continue;
    }
    const day = d.getDate();
    const hours = d.getHours();
    switch (ch) {
      case "d": out += pad(day); break;
      case "D": out += DAYS[d.getDay()].slice(0, 3); break;
      case "j": out += day; break;
      case "l": out += DAYS[d.getDay()]; break;
      case "N": out += d.getDay() || 7; break;
      case "S": out += day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th"; break;
      case "w": out += d.getDay(); break;
      case "z": out += Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), day) - Date.UTC(d.getFullYear(), 0, 1)) / 86400000); break;
      case "F": out += MONTHS[d.getMonth()]; break;
      case "M": out += MONTHS[d.getMonth()].slice(0, 3); break;
      case "m": out += pad(d.getMonth() + 1); break;
      case "n": out += d.getMonth() + 1; break;
      case "t": out += new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); break;
      case "L": out += new Date(d.getFullYear(), 1, 29).getDate() === 29 ? 1 : 0; break;
      case "Y": out += d.getFullYear(); break;
      case "y": out += pad(d.getFullYear() % 100); break;
      case "a": out += hours < 12 ? "am" : "pm"; break;
      case "A": out += hours < 12 ? "AM" : "PM"; break;
      case "g": out += hours % 12 || 12; break;
      case "G": out += hours; break;
      case "h": out += pad(hours % 12 || 12); break;
      case "H": out += pad(hours); break;
      case "i": out += pad(d.getMinutes()); break;
      case "s": out += pad(d.getSeconds()); break;
      case "u": out += "000000"; break;
      case "v": out += pad(d.getMilliseconds(), 3); break;
      case "e": out += Intl.DateTimeFormat().resolvedOptions().timeZone; break;
      case "T": out += offsetString(d, true) === "+00:00" ? "UTC" : offsetString(d, true); break;
      case "P": out += offsetString(d, true); break;
      case "O": out += offsetString(d, false); break;
      case "Z": out += -d.getTimezoneOffset() * 60; break;
      case "c": out += phpDate("Y-m-d\\TH:i:sP", Math.floor(d.getTime() / 1000)); break;
      case "r": out += phpDate("D, d M Y H:i:s O", Math.floor(d.getTime() / 1000)); break;
      case "U": out += Math.floor(d.getTime() / 1000); break;
      default: out += ch;
    }
  }
  return out;
}

/**
 * strtotime() for the formats the admin data contains: ISO 8601 ("c"), "Y-m-d H:i:s", "Y-m-d" and RFC dates.
 * Values without an offset are read in the server's timezone, like PHP. Returns null where PHP returns false.
 */
export function phpStrtotime(value: unknown): number | null {
  const s = String(value ?? "").trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i);
  if (m) {
    const [y, mo, d, h, mi, se] = [m[1], m[2], m[3], m[4] ?? "0", m[5] ?? "0", m[6] ?? "0"].map(Number);
    if (m[7]) {
      const tz = m[7].toUpperCase() === "Z" ? 0 : (m[7][0] === "-" ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(-2)));
      return Math.floor((Date.UTC(y, mo - 1, d, h, mi, se) - tz * 60000) / 1000);
    }
    return Math.floor(new Date(y, mo - 1, d, h, mi, se).getTime() / 1000);
  }
  if (s === "now") return Math.floor(Date.now() / 1000);
  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 1000);
}

/** time() */
export function time(): number {
  return Math.floor(Date.now() / 1000);
}

/** preg_replace-style slug helpers are module specific; this is PHP's trim() character set. */
export function phpTrim(value: string, chars = " \t\n\r\0\x0B"): string {
  let start = 0;
  let end = value.length;
  while (start < end && chars.includes(value[start])) start++;
  while (end > start && chars.includes(value[end - 1])) end--;
  return value.slice(start, end);
}
