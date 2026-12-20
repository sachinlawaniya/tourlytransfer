// Shared bits of admin/fleet.php, services.php and enquiries.php.
import { e, phpString } from "./php";

/** (string)$value / "$value" for the values these pages concatenate (null -> ""). */
export function s(value: unknown): string {
  return phpString(value);
}

function hex4(code: number, upper: boolean): string {
  const h = code.toString(16).padStart(4, "0");
  return `\\u${upper ? h.toUpperCase() : h}`;
}

function encodeString(value: string, hexFlags: boolean): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    const code = value.charCodeAt(i);
    if (ch === '"') out += hexFlags ? "\\u0022" : '\\"';
    else if (ch === "\\") out += "\\\\";
    else if (ch === "/") out += "\\/";
    else if (hexFlags && ch === "<") out += "\\u003C";
    else if (hexFlags && ch === ">") out += "\\u003E";
    else if (hexFlags && ch === "&") out += "\\u0026";
    else if (hexFlags && ch === "'") out += "\\u0027";
    else if (ch === "\b") out += "\\b";
    else if (ch === "\f") out += "\\f";
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (code < 0x20 || code >= 0x80) out += hex4(code, false);
    else out += ch;
  }
  return out + '"';
}

function encodeValue(value: unknown, hexFlags: boolean): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return encodeString(value, hexFlags);
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "0";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return `[${value.map((v) => encodeValue(v, hexFlags)).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
    return `{${entries.map(([k, v]) => `${encodeString(k, hexFlags)}:${encodeValue(v, hexFlags)}`).join(",")}}`;
  }
  return "null";
}

/** json_encode($v, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) */
export function jsonEncodeHex(value: unknown): string {
  return encodeValue(value, true);
}

/** strtolower(preg_replace('/[^a-z0-9_-]/', '-', $name)) — byte-wise, like preg without /u. */
export function phpSlugId(name: string): string {
  let out = "";
  for (const byte of Buffer.from(name, "utf8")) {
    const ch = String.fromCharCode(byte);
    out += /[a-z0-9_-]/.test(ch) ? ch : "-";
  }
  return out;
}

/** array_filter(array_map('trim', explode("\n", $str))) followed by array_values() */
export function linesToList(value: string, trim: (v: string) => string): string[] {
  return value
    .split("\n")
    .map(trim)
    .filter((v) => v !== "" && v !== "0");
}

/** The tt-alert notice block these pages print inside .tt-content. */
export function alertBox(notice: string, noticeType: string): string {
  if (!notice) return "";
  return `        <div class="tt-alert tt-alert-${noticeType === "err" ? "danger" : "success"}">
          <div class="tt-alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div>${e(notice)}</div>
        </div>
`;
}

/** includes/footer.php */
export const ADMIN_FOOTER = `    </div><!-- /.tt-content -->
  </main><!-- /.tt-main-area -->
</div><!-- /.tt-admin-shell -->

<!-- Admin JS Logic -->
<script src="assets/js/admin.js"></script>
</body>
</html>
`;

function charWidth(cp: number): number {
  if (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0xa4cf && cp !== 0x303f) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x20000 && cp <= 0x2fffd) ||
    (cp >= 0x30000 && cp <= 0x3fffd)
  ) {
    return 2;
  }
  return 1;
}

/** mb_strimwidth($str, 0, $width, $marker) */
export function mbStrimwidth(value: string, width: number, marker: string): string {
  const chars = Array.from(value);
  const widthOf = (list: string[]) => list.reduce((n, c) => n + charWidth(c.codePointAt(0) ?? 0), 0);
  if (widthOf(chars) <= width) return value;
  const limit = width - widthOf(Array.from(marker));
  let out = "";
  let used = 0;
  for (const c of chars) {
    const w = charWidth(c.codePointAt(0) ?? 0);
    if (used + w > limit) break;
    out += c;
    used += w;
  }
  return out + marker;
}
