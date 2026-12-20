import fs from "node:fs";
import path from "node:path";

// `next start` only serves the public/ files that existed when it booted. Files the admin panel uploads
// afterwards (media library, blog images) are served by app/site-file/[...path] instead.

export const PUBLIC_DIR = path.join(process.cwd(), "public");
export const RUNTIME_FILE_PREFIX = "/site-file";

let bootFiles: Set<string> | null = null;

function snapshot(dir: string, base: string, out: Set<string>) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = `${base}/${entry.name}`;
    if (entry.isDirectory()) snapshot(path.join(dir, entry.name), rel, out);
    else out.add(rel);
  }
}

/** Absolute path inside public/ for a URL pathname, or null if it escapes the folder. */
export function publicFileFor(pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = path.join(PUBLIC_DIR, decoded);
  return file.startsWith(PUBLIC_DIR + path.sep) ? file : null;
}

/** True when the request is for a file that appeared in public/ after the server started. */
export function isRuntimePublicFile(pathname: string): boolean {
  if (!/\.[a-z0-9]+$/i.test(pathname) || /\.(html?|php)$/i.test(pathname)) return false;
  if (!bootFiles) {
    bootFiles = new Set();
    try {
      snapshot(PUBLIC_DIR, "", bootFiles);
    } catch {
      // no public dir
    }
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (bootFiles.has(decoded)) return false;
  const file = publicFileFor(pathname);
  return !!file && fs.existsSync(file) && fs.statSync(file).isFile();
}

const MIME: Record<string, string> = {
  ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
  ".svg": "image/svg+xml", ".avif": "image/avif", ".ico": "image/x-icon", ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml", ".pdf": "application/pdf", ".woff2": "font/woff2", ".mp4": "video/mp4",
};

/** Same lifetimes as the .htaccess mod_expires rules mirrored in next.config.ts. */
export function cacheControlFor(file: string): string | null {
  const ext = path.extname(file).toLowerCase();
  if ([".webp", ".jpg", ".jpeg", ".svg"].includes(ext)) return "public, max-age=2592000";
  if ([".css", ".js"].includes(ext)) return "public, max-age=604800";
  return null;
}

export function mimeFor(file: string): string {
  return MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}
