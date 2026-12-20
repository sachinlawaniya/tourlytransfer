/**
 * TourlyTransfer Admin Authentication & Security Guard with RBAC Permissions (port of admin/includes/auth.php)
 */
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { ADMIN_CONFIG_FILE, ADMIN_DATA_DIR, ensureDir, readJsonFile } from "./paths";
import { html, redirect, type AdminContext } from "./context";
import { adminDb, named } from "./db";
import { asciiLower, jsonEncode, passwordHash, phpDate, phpEmpty, phpStrtotime, randomHex, hashEquals } from "./php";
import { renderAccessDenied } from "./layout";

const DEFAULT_CMS_PASSWORD = "Tourly@2026";

/** CMS_PASSWORD: the environment wins, then the password saved from Settings, then the shipped default. */
export function cmsPassword(): string {
  if (process.env.CMS_PASSWORD) return process.env.CMS_PASSWORD;
  const saved = readJsonFile<{ cms_password?: unknown }>(ADMIN_CONFIG_FILE);
  return typeof saved?.cms_password === "string" ? saved.cms_password : DEFAULT_CMS_PASSWORD;
}

export function saveCmsPassword(password: string): boolean {
  try {
    ensureDir(path.dirname(ADMIN_CONFIG_FILE));
    fs.writeFileSync(ADMIN_CONFIG_FILE, JSON.stringify({ cms_password: password }, null, 4));
    return true;
  } catch {
    return false;
  }
}

// How many timestamped backups to keep per page (oldest pruned first)
export const CMS_BACKUPS_PER_PAGE = 10;

type PermissionInfo = { label: string; desc: string; group: string };

// Available modular permissions in TourlyTransfer Executive Portal
export const ADMIN_PERMISSIONS: Record<string, PermissionInfo> = {
  dashboard: { label: "Dashboard & KPIs", desc: "Overview analytics, quick statistics, revenue KPIs", group: "General" },
  bookings: { label: "Bookings Management", desc: "View, filter, manage customer ride bookings", group: "Operations" },
  enquiries: { label: "Customer Enquiries", desc: "Customer contact & quotation inquiries", group: "Operations" },
  fleet: { label: "Fleet Management", desc: "Mercedes fleet specs, vehicle classes, media", group: "Operations" },
  services: { label: "Services & Transfers", desc: "Airport transfers, chauffeur services, events", group: "Operations" },
  pricing: { label: "Day Trips & Pricing", desc: "Day trips catalogue, rates, pricing calculator", group: "Operations" },
  blogs: { label: "Blog CMS & Editor", desc: "Article authoring, rich editor, media, SEO SERP", group: "Content" },
  cms: { label: "Website Content", desc: "Page copy, headlines, static website editor", group: "Content" },
  media: { label: "Media Library", desc: "Asset browser, uploads, photography", group: "Content" },
  reviews: { label: "Google Reviews", desc: "Customer testimonials, ratings, approvals", group: "Content" },
  translations: { label: "Translations (6)", desc: "Multilingual versions (DE, FR, IT, ES, AR, ZH)", group: "Content" },
  seo: { label: "SEO & Sitemap", desc: "Meta tags, sitemap.xml generator, crawl config", group: "Marketing" },
  users: { label: "Admin Users & Roles", desc: "Create admin accounts, assign granular permissions", group: "Security" },
  settings: { label: "Portal Settings", desc: "Master password, security, revisions & backups", group: "Security" },
};

// Preset Role Mappings
export const ADMIN_ROLE_PRESETS: Record<string, { label: string; desc: string; permissions: string[] }> = {
  SUPER_ADMIN: {
    label: "Super Administrator",
    desc: "Full unrestricted access across all portal modules",
    permissions: ["*"],
  },
  BOOKING_MANAGER: {
    label: "Booking & Dispatch Manager",
    desc: "Manage live bookings, customer ride requests, and incoming enquiries",
    permissions: ["dashboard", "bookings", "enquiries"],
  },
  CONTENT_EDITOR: {
    label: "Content & Editorial Manager",
    desc: "Author blogs, manage website content, media assets, reviews, and SEO",
    permissions: ["dashboard", "blogs", "cms", "media", "reviews", "translations", "seo"],
  },
  OPERATIONS_MANAGER: {
    label: "Fleet & Operations Manager",
    desc: "Manage vehicles, service offerings, day trip itineraries, and pricing",
    permissions: ["dashboard", "fleet", "services", "pricing"],
  },
  CUSTOM: {
    label: "Custom Role",
    desc: "Customized individual module-by-module permission set",
    permissions: [],
  },
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  permissions: string[];
  isActive: boolean;
  createdAt: string | null;
  lastLogin: string | null;
  [key: string]: unknown;
};

const USERS_FILE = path.join(ADMIN_DATA_DIR, "users.json");

export function adminIsAuthenticated(ctx: AdminContext): boolean {
  return !phpEmpty(ctx.session.data.cms_ok);
}

/** admin_require_auth(): a redirect Response when not signed in, otherwise null. */
export function adminRequireAuth(ctx: AdminContext): Response | null {
  return adminIsAuthenticated(ctx) ? null : redirect("login.php");
}

export async function adminGetUsers(ctx: AdminContext): Promise<AdminUser[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `admin_users` ORDER BY `created_at` ASC");
      if (rows.length) {
        return rows.map((r) => {
          let perms: unknown = ["*"];
          if (!phpEmpty(r.permissions_json)) {
            try {
              perms = JSON.parse(r.permissions_json);
            } catch {
              perms = null;
            }
          }
          return {
            id: r.id,
            name: r.name,
            email: r.email,
            password_hash: r.password_hash,
            role: r.role || "CUSTOM",
            permissions: Array.isArray(perms) || (perms && typeof perms === "object") ? Object.values(perms as object) : ["*"],
            isActive: !phpEmpty(r.is_active),
            createdAt: r.created_at,
            lastLogin: r.last_login,
          };
        });
      }
    } catch (error) {
      console.error(`[Auth] DB query error: ${(error as Error).message}`);
    }
  }

  if (!fs.existsSync(USERS_FILE)) {
    const defaultUsers: AdminUser[] = [
      {
        id: "usr_master_admin",
        name: "TourlyTransfer Super Admin",
        email: "admin@tourlytransfer.com",
        password_hash: passwordHash(cmsPassword()),
        role: "SUPER_ADMIN",
        permissions: ["*"],
        isActive: true,
        createdAt: phpDate("c"),
        lastLogin: phpDate("c"),
      },
    ];
    try {
      fs.writeFileSync(USERS_FILE, jsonEncode(defaultUsers, { pretty: true, unescapedSlashes: true }));
    } catch {
      // @file_put_contents
    }
    return defaultUsers;
  }
  const data = readJsonFile<unknown>(USERS_FILE);
  return Array.isArray(data) ? (data as AdminUser[]) : [];
}

export async function adminSaveUsers(ctx: AdminContext, users: AdminUser[]): Promise<boolean> {
  // 1. Save to Hostinger MariaDB
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const sql = `
                INSERT INTO \`admin_users\` (
                    \`id\`, \`name\`, \`email\`, \`password_hash\`, \`role\`, \`permissions_json\`, \`is_active\`, \`last_login\`, \`created_at\`, \`updated_at\`
                ) VALUES (
                    :id, :name, :email, :password_hash, :role, :permissions_json, :is_active, :last_login, :created_at, NOW()
                ) ON DUPLICATE KEY UPDATE
                    \`name\` = VALUES(\`name\`),
                    \`email\` = VALUES(\`email\`),
                    \`password_hash\` = VALUES(\`password_hash\`),
                    \`role\` = VALUES(\`role\`),
                    \`permissions_json\` = VALUES(\`permissions_json\`),
                    \`is_active\` = VALUES(\`is_active\`),
                    \`last_login\` = VALUES(\`last_login\`),
                    \`updated_at\` = NOW()
            `;
      const activeIds: string[] = [];
      for (const u of users) {
        activeIds.push(u.id);
        const lastLoginTs = !phpEmpty(u.lastLogin) ? phpStrtotime(u.lastLogin) : null;
        const createdTs = !phpEmpty(u.createdAt) ? phpStrtotime(u.createdAt) : null;
        await pdo.execute(
          sql,
          named({
            ":id": u.id,
            ":name": u.name,
            ":email": asciiLower(u.email),
            ":password_hash": u.password_hash,
            ":role": u.role ?? "CUSTOM",
            ":permissions_json": jsonEncode(u.permissions ?? ["*"], { unescapedSlashes: true }),
            ":is_active": !phpEmpty(u.isActive) ? 1 : 0,
            ":last_login": !phpEmpty(u.lastLogin) ? phpDate("Y-m-d H:i:s", lastLoginTs ?? 0) : null,
            ":created_at": !phpEmpty(u.createdAt) ? phpDate("Y-m-d H:i:s", createdTs ?? 0) : phpDate("Y-m-d H:i:s"),
          }),
        );
      }

      if (activeIds.length) {
        const inClause = activeIds.map(() => "?").join(",");
        const conn = pdo as unknown as { config: { namedPlaceholders: boolean } };
        conn.config.namedPlaceholders = false;
        try {
          await pdo.execute(`DELETE FROM \`admin_users\` WHERE \`id\` NOT IN (${inClause})`, activeIds);
        } finally {
          conn.config.namedPlaceholders = true;
        }
      }
    } catch (error) {
      console.error(`[Auth] DB save error: ${(error as Error).message}`);
    }
  }

  // 2. Sync local JSON cache
  try {
    ensureDir(ADMIN_DATA_DIR);
    const tmp = `${USERS_FILE}.tmp.${randomHex(4)}`;
    fs.writeFileSync(tmp, jsonEncode(users, { pretty: true, unescapedSlashes: true, unescapedUnicode: true }));
    fs.renameSync(tmp, USERS_FILE);
    return true;
  } catch {
    return false;
  }
}

export async function adminFindUserByEmail(ctx: AdminContext, email: string): Promise<AdminUser | null> {
  const needle = asciiLower(email.trim());
  for (const u of await adminGetUsers(ctx)) {
    if (asciiLower(u.email ?? "") === needle) return u;
  }
  return null;
}

export async function adminFindUserById(ctx: AdminContext, id: string): Promise<AdminUser | null> {
  for (const u of await adminGetUsers(ctx)) {
    if ((u.id ?? "") === id) return u;
  }
  return null;
}

export async function adminCurrentUser(ctx: AdminContext): Promise<AdminUser | null> {
  if (!adminIsAuthenticated(ctx)) return null;
  const s = ctx.session.data;
  const id = typeof s.user_id === "string" ? s.user_id : "";
  if (id) {
    const u = await adminFindUserById(ctx, id);
    if (u) return u;
  }
  return {
    id: "usr_master_admin",
    name: (s.user_name as string) ?? "TourlyTransfer Super Admin",
    email: (s.user_email as string) ?? "admin@tourlytransfer.com",
    role: (s.user_role as string) ?? "SUPER_ADMIN",
    permissions: (s.user_permissions as string[]) ?? ["*"],
    isActive: true,
    password_hash: "",
    createdAt: null,
    lastLogin: null,
  };
}

export function adminHasPermission(ctx: AdminContext, perm: string): boolean {
  if (!adminIsAuthenticated(ctx)) return false;

  // Super Admin has master access to all modules
  const role = (ctx.session.data.user_role as string) ?? "SUPER_ADMIN";
  if (role === "SUPER_ADMIN") return true;

  const permissions = ctx.session.data.user_permissions ?? ["*"];
  if (!permissions || typeof permissions !== "object") return false;
  const list = Object.values(permissions);
  if (list.includes("*")) return true;

  return list.includes(perm);
}

/** admin_require_permission(): redirect or the 403 page as a Response, otherwise null. */
export async function adminRequirePermission(ctx: AdminContext, perm: string): Promise<Response | null> {
  const authFail = adminRequireAuth(ctx);
  if (authFail) return authFail;
  if (!adminHasPermission(ctx, perm)) {
    return html(await renderAccessDenied(ctx, "Access Prohibited"), 403);
  }
  return null;
}

export function adminLogout(ctx: AdminContext): void {
  ctx.session.destroy();
}

export function adminCsrfToken(ctx: AdminContext): string {
  if (phpEmpty(ctx.session.data.csrf)) ctx.session.data.csrf = randomHex(16);
  return ctx.session.data.csrf as string;
}

export function adminVerifyCsrf(ctx: AdminContext, token: unknown): boolean {
  if (phpEmpty(token) || phpEmpty(ctx.session.data.csrf) || typeof token !== "string") return false;
  return hashEquals(String(ctx.session.data.csrf), token);
}
