import { NextResponse, type NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { isRuntimePublicFile, PUBLIC_DIR, RUNTIME_FILE_PREFIX } from "./lib/runtime-public";

const SITE_DIR = path.join(process.cwd(), "content", "site");

// Rule-for-rule port of the original .htaccess (canonical host, 301s, clean URLs, blocked paths, security headers).

const CANONICAL_HOST = "tourlytransfer.com";

/** Directories that existed in the original document root; trailing slashes are kept for these. */
const DIRECTORIES = new Set([
  "ar", "de", "es", "fr", "it", "zh",
  "admin", "assets", "assets/fontawesome", "assets/fontawesome/css", "assets/fontawesome/webfonts",
  "includes", "payment",
]);
const LANGUAGE_DIRECTORIES = new Set(["ar", "de", "es", "fr", "it", "zh"]);

const RETIRED_REDIRECTS: [RegExp, string][] = [
  [/^blog-vienna-salzburg-drive(\.html)?\/?$/, "/blog-how-long-does-it-take-to-drive-from-vienna-to-salzburg"],
  [/^blog-vienna-to-salzburg-via-hallstatt-how-to-plan-a-one-way-trip-with-luggage(\.html)?\/?$/, "/blog-how-long-does-it-take-to-drive-from-vienna-to-salzburg"],
  [/^blog-do-you-tip-in-vienna-complete-tipping-guide-2026(\.html)?\/?$/, "/blog-vienna-tipping-guide"],
  [/^blog-tipping-etiquette-in-austria-a-complete-guide-for-tourists(\.html)?\/?$/, "/blog-vienna-tipping-guide"],
  [/^blog-7-best-cities-to-visit-in-austria-a-complete-travel-guide(\.html)?\/?$/, "/blog-7-best-cities-to-visit-in-austria-complete-travel-guide"],
  [/^blog-corporate-account-setup(\.html)?\/?$/, "/corporate-chauffeur"],
  [/^blog-airport-transfers-in-vienna-what-to-know-before-booking(\.html)?\/?$/, "/blog-airport-taxi-transfers-in-vienna"],
  [/^it\/blog\/?$/, "/blog"],
  [/^blog-luxury-travel-in-vienna-a-private-access-and-booking-guide(\.html)?\/?$/, "/blog-luxury-travel-in-vienna-the-complete-vip-private-travel-guide"],
  [/^blog-vienna-airport-vie-know-before-you-go-a-traveler-s-guide(\.html)?\/?$/, "/blog-vienna-airport-guide-terminals-transport-2026"],
  [/^blog-vienna-to-graz-by-car(\.html)?\/?$/, "/blog-how-to-get-from-vienna-to-graz-by-car"],
  [/^blog-vienna-to-hallstatt-without-a-car-train-tour-or-private-driver(\.html)?\/?$/, "/blog-vienna-to-hallstatt-without-a-car"],
];

const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function withSecurityHeaders(response: NextResponse) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value);
  return response;
}

function redirect301(request: NextRequest, location: string) {
  const target = /^https?:\/\//.test(location) ? location : new URL(location, request.url).toString();
  return withSecurityHeaders(NextResponse.redirect(target, 301));
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();

  if (host === `www.${CANONICAL_HOST}`) {
    return redirect301(request, `https://${CANONICAL_HOST}${pathname}${search}`);
  }
  if (host === CANONICAL_HOST && forwardedProto === "http") {
    return redirect301(request, `https://${CANONICAL_HOST}${pathname}${search}`);
  }

  const path = pathname.slice(1);

  if (/^(index\.html|index\.php|home|home-2|new-home|dummy-home)$/.test(path)) {
    return redirect301(request, `/${search}`);
  }

  const langIndex = path.match(/^([a-z]{2})\/index\.(html|php)$/);
  if (langIndex) return redirect301(request, `/${langIndex[1]}/${search}`);

  if (/^[a-z]{2}$/.test(path) && LANGUAGE_DIRECTORIES.has(path)) {
    return redirect301(request, `/${path}/${search}`);
  }

  // mod_dir DirectorySlash for the admin panel directory
  if (path === "admin") return redirect301(request, `/admin/${search}`);

  if (path.length > 0 && path.endsWith("/") && !DIRECTORIES.has(path.replace(/\/+$/, ""))) {
    const stripped = path.replace(/^\/+/, "").replace(/\/+$/, "");
    if (stripped) return redirect301(request, `/${stripped}${search}`);
  }

  for (const [pattern, target] of RETIRED_REDIRECTS) {
    if (pattern.test(path)) return redirect301(request, `${target}${search}`);
  }

  if (!/^\/admin(\/|$)/i.test(pathname) && request.method !== "POST" && /\.html$/i.test(pathname)) {
    return redirect301(request, `/${pathname.replace(/^\/+/, "").slice(0, -5)}${search}`);
  }

  if (/^\/(admin\/backups|payment\/logs)\//i.test(pathname) || /\.(bak|imgbak|log)$/i.test(pathname)) {
    return withSecurityHeaders(new NextResponse("Forbidden", { status: 403 }));
  }

  if (isRuntimePublicFile(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `${RUNTIME_FILE_PREFIX}${pathname}`;
    return withSecurityHeaders(NextResponse.rewrite(url));
  }

  const blogSlug = path.match(/^blog\/([a-z0-9-]+)\/?$/);
  if (blogSlug) {
    if (!siteResourceExists(`/blog-${blogSlug[1]}`)) return notFound();
    const url = request.nextUrl.clone();
    url.pathname = `/blog-${blogSlug[1]}`;
    return withSecurityHeaders(NextResponse.rewrite(url));
  }

  if (!siteResourceExists(pathname)) return notFound();

  return withSecurityHeaders(NextResponse.next());
}

// Paths handled by route handlers rather than files (the PHP scripts and the admin panel).
const SCRIPT_ROUTES = new Set([
  "/payment/quote.php", "/payment/create-checkout-session.php", "/payment/create-booking-request.php",
  "/payment/verify.php", "/payment/webhook.php", "/payment/submit-enquiry.php",
  "/create-checkout-session.php", "/create-booking-request.php", "/verify.php", "/webhook.php",
]);

/** Whether Apache would have found something at this path (a page, a static file or a PHP script). */
function siteResourceExists(pathname: string): boolean {
  if (SCRIPT_ROUTES.has(pathname) || /^\/admin(\/|$)/.test(pathname) || pathname.startsWith(`${RUNTIME_FILE_PREFIX}/`)) return true;
  let rel: string;
  try {
    rel = decodeURIComponent(pathname).replace(/^\/+/, "");
  } catch {
    return false;
  }
  if (rel.split("/").some((part) => part === "..")) return false;
  const isFile = (file: string) => {
    try {
      return fs.statSync(file).isFile();
    } catch {
      return false;
    }
  };
  if (rel === "" || rel.endsWith("/")) return isFile(path.join(SITE_DIR, rel, "index.html"));
  return isFile(path.join(SITE_DIR, `${rel}.html`)) || isFile(path.join(SITE_DIR, rel, "index.html")) || isFile(path.join(PUBLIC_DIR, rel));
}

/** ErrorDocument 404 /404.html */
function notFound() {
  let body = "Not Found";
  try {
    body = fs.readFileSync(path.join(SITE_DIR, "404.html"), "utf8");
  } catch {
    // keep plain text
  }
  return withSecurityHeaders(new NextResponse(body, { status: 404, headers: { "Content-Type": "text/html; charset=UTF-8" } }));
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
