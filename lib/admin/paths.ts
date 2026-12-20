import fs from "node:fs";
import path from "node:path";
import { ADMIN_DATA_DIR, PAYMENT_LOG_DIR, STORAGE_DIR } from "../payment/config";
import { SITE_DIR } from "../site";

export { ADMIN_DATA_DIR, PAYMENT_LOG_DIR, STORAGE_DIR };

/** The PHP document root is split in two here: HTML pages live in content/site, every other file in public/. */
export const PUBLIC_DIR = path.join(process.cwd(), "public");

/** admin/backups */
export const ADMIN_BACKUP_DIR = path.join(STORAGE_DIR, "admin", "backups");
/** Holds the password that admin/settings.php used to write into admin/config.php. */
export const ADMIN_CONFIG_FILE = path.join(STORAGE_DIR, "admin", "config.json");
export const ADMIN_SESSION_DIR = path.join(STORAGE_DIR, "admin", "sessions");

/** Absolute path for a file the PHP code addressed as SITE_ROOT . '/' . $relative. */
export function sitePath(relative: string): string {
  const rel = relative.replace(/\\/g, "/").replace(/^\/+/, "");
  return /\.html?$/i.test(rel) ? path.join(SITE_DIR, rel) : path.join(PUBLIC_DIR, rel);
}

/** glob(SITE_ROOT . '/*.html'), sorted like glob(). */
export function siteRootHtmlFiles(): string[] {
  return fs
    .readdirSync(SITE_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".html"))
    .map((d) => d.name)
    .sort()
    .map((name) => path.join(SITE_DIR, name));
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

/** @file_get_contents() — null instead of false. */
export function readFileOrNull(file: string): string | null {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/** @file_put_contents() — creates no directories, returns false on failure like PHP. */
export function writeFileSafe(file: string, contents: string | Buffer, append = false): boolean {
  try {
    if (append) fs.appendFileSync(file, contents);
    else fs.writeFileSync(file, contents);
    return true;
  } catch {
    return false;
  }
}

/** json_decode(file_get_contents($file), true) with PHP's "not an array" fallback left to the caller. */
export function readJsonFile<T = unknown>(file: string): T | null {
  const raw = readFileOrNull(file);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
