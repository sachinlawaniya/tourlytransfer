import fs from "node:fs";
import { AdminSession, SESSION_COOKIE } from "./session";
import { SITE_DIR } from "../site";
import path from "node:path";

// Per-request equivalent of PHP's superglobals for the admin scripts.

/** A PHP request value: string, or nested array/map for "name[]" / "name[key]" fields. */
export type PhpValue = string | PhpArray;
export interface PhpArray {
  [key: string]: PhpValue;
}

/** One entry of $_FILES; data replaces tmp_name. error is UPLOAD_ERR_OK (0) or UPLOAD_ERR_NO_FILE (4). */
export type UploadedFile = { name: string; type: string; size: number; error: number; data: Buffer };
export type FilesValue = UploadedFile | { [key: string]: FilesValue };

export type AdminContext = {
  request: Request;
  url: URL;
  method: string;
  /** basename($_SERVER['PHP_SELF']) */
  script: string;
  host: string;
  isHttps: boolean;
  get: PhpArray;
  post: PhpArray;
  files: Record<string, FilesValue>;
  session: AdminSession;
};

/** Builds nested PHP arrays from "a[b][]" style keys, exactly as PHP populates $_GET / $_POST. */
export function setPhpParam(target: PhpArray, rawKey: string, value: PhpValue) {
  const open = rawKey.indexOf("[");
  if (open <= 0 || !rawKey.includes("]", open)) {
    target[rawKey.replace(/[ .[]/g, "_")] = value;
    return;
  }
  const base = rawKey.slice(0, open).replace(/[ .]/g, "_");
  const parts: string[] = [];
  const re = /\[([^\]]*)\]/g;
  re.lastIndex = open;
  let m: RegExpExecArray | null;
  let consumed = open;
  while ((m = re.exec(rawKey)) && m.index === consumed) {
    parts.push(m[1]);
    consumed = re.lastIndex;
  }
  let node = target;
  const keys = [base, ...parts];
  for (let i = 0; i < keys.length; i++) {
    let key = keys[i];
    if (key === "" && i > 0) {
      const numeric = Object.keys(node).filter((k) => /^\d+$/.test(k)).map(Number);
      key = String(numeric.length ? Math.max(...numeric) + 1 : 0);
    }
    if (i === keys.length - 1) {
      node[key] = value;
    } else {
      if (typeof node[key] !== "object") node[key] = {};
      node = node[key] as PhpArray;
    }
  }
}

function parseSearch(params: URLSearchParams): PhpArray {
  const out: PhpArray = {};
  for (const [k, v] of params) setPhpParam(out, k, v);
  return out;
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export async function createContext(request: Request, script: string): Promise<AdminContext> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const isHttps = proto ? proto === "https" : url.protocol === "https:";

  const post: PhpArray = {};
  const files: Record<string, FilesValue> = {};
  if (method === "POST") {
    const type = request.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await request.formData();
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") {
          setPhpParam(post, key, value);
        } else {
          const data = Buffer.from(await value.arrayBuffer());
          const file: UploadedFile = {
            name: value.name,
            type: value.type || "application/octet-stream",
            size: data.length,
            error: value.name === "" && data.length === 0 ? 4 : 0,
            data,
          };
          setPhpParam(files as PhpArray, key, file as unknown as PhpValue);
        }
      }
    } else if (type.includes("application/x-www-form-urlencoded")) {
      Object.assign(post, parseSearch(new URLSearchParams(await request.text())));
    }
  }

  const cookies = parseCookies(request.headers.get("cookie"));
  return {
    request,
    url,
    method,
    script,
    host,
    isHttps,
    get: parseSearch(url.searchParams),
    post,
    files,
    session: new AdminSession(cookies[SESSION_COOKIE] ?? null),
  };
}

/** $arr['key'] ?? '' as a string (arrays become ''), the common pattern in the PHP forms. */
export function str(source: PhpArray | Record<string, unknown>, key: string, fallback = ""): string {
  const v = (source as Record<string, unknown>)[key];
  return typeof v === "string" ? v : v === undefined || v === null ? fallback : typeof v === "object" ? fallback : String(v);
}

/** $arr['key'] as an array (PHP arrays from "key[]" fields), or [] */
export function arr(source: PhpArray, key: string): PhpValue[] {
  const v = source[key];
  return v && typeof v === "object" ? Object.values(v) : [];
}

export function html(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=UTF-8", ...headers } });
}

/** header('Location: ...'); exit; — PHP sends a 302 with the location as written. */
export function redirect(location: string, status = 302): Response {
  return new Response(null, { status, headers: { Location: location } });
}

/** Apache's 404 for paths that have no PHP script behind them. */
export function notFound(): Response {
  return html(fs.readFileSync(path.join(SITE_DIR, "404.html"), "utf8"), 404);
}
