import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ADMIN_SESSION_DIR, ensureDir } from "./paths";

// File-backed replacement for PHP's native sessions (PHPSESSID cookie scoped to /admin/, like auth.php configured).

export const SESSION_COOKIE = "PHPSESSID";
const SESSION_MAX_IDLE_SECONDS = 1440 * 60;

export type SessionData = Record<string, unknown>;

export class AdminSession {
  data: SessionData = {};
  private id: string | null;
  private destroyed = false;
  private original = "{}";

  constructor(id: string | null) {
    this.id = id && /^[a-zA-Z0-9,-]{22,128}$/.test(id) ? id : null;
    if (this.id) {
      try {
        const file = this.file(this.id);
        const stat = fs.statSync(file);
        if (Date.now() - stat.mtimeMs < SESSION_MAX_IDLE_SECONDS * 1000) {
          this.original = fs.readFileSync(file, "utf8");
          this.data = JSON.parse(this.original) ?? {};
        }
      } catch {
        this.data = {};
      }
    }
  }

  private file(id: string) {
    return path.join(ADMIN_SESSION_DIR, `sess_${id}.json`);
  }

  /** $_SESSION = []; session_destroy(); */
  destroy() {
    this.data = {};
    this.destroyed = true;
    if (this.id) fs.rmSync(this.file(this.id), { force: true });
  }

  /** Persists the session and returns the Set-Cookie value to send, if any. */
  commit(secure: boolean): string | null {
    const attrs = `Path=/admin/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
    if (this.destroyed) {
      if (!this.id) return null;
      return `${SESSION_COOKIE}=deleted; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; ${attrs}`;
    }
    let cookie: string | null = null;
    if (!this.id) {
      this.id = crypto.randomBytes(20).toString("hex");
      cookie = `${SESSION_COOKIE}=${this.id}; ${attrs}`;
    }
    const serialized = JSON.stringify(this.data);
    ensureDir(ADMIN_SESSION_DIR);
    const file = this.file(this.id);
    if (serialized !== this.original || !fs.existsSync(file)) fs.writeFileSync(file, serialized);
    else fs.utimesSync(file, new Date(), new Date());
    return cookie;
  }
}
