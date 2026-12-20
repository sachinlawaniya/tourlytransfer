// Smoke test for the ported admin panel: login, session, every module page, CSRF rejection, logout.
// Usage: node scripts/check-admin.mjs http://localhost:3100 [masterPassword]
const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
const password = process.argv[3] ?? process.env.CMS_PASSWORD ?? "Tourly@2026";

let cookie = "";
const failures = [];

async function request(path, init = {}) {
  const res = await fetch(base + path, {
    redirect: "manual",
    ...init,
    headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) },
  });
  const set = res.headers.get("set-cookie");
  if (set) {
    const m = set.match(/PHPSESSID=([^;]*)/);
    if (m) cookie = m[1] === "deleted" ? "" : `PHPSESSID=${m[1]}`;
  }
  return { status: res.status, location: res.headers.get("location"), body: await res.text() };
}

function check(label, ok, detail = "") {
  if (!ok) failures.push(`${label}${detail ? `: ${detail}` : ""}`);
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
}

const form = (data) => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(data).toString(),
});

let r = await request("/admin");
check("/admin -> /admin/ 301", r.status === 301 && r.location?.endsWith("/admin/"), `${r.status} ${r.location}`);
r = await request("/admin/");
check("/admin/ -> login.php", r.status === 302 && r.location === "login.php", `${r.status} ${r.location}`);
r = await request("/admin/dashboard.php");
check("dashboard requires auth", r.status === 302 && r.location === "login.php", `${r.status} ${r.location}`);
r = await request("/admin/login.php");
check("login page renders", r.status === 200 && r.body.includes("EXECUTIVE MANAGEMENT CONSOLE"));
r = await request("/admin/login.php", form({ email: "", password: "wrong" }));
check("bad password rejected", r.status === 200 && r.body.includes("Invalid administrator credentials"));
r = await request("/admin/login.php", form({ email: "", password }));
check("master password login", r.status === 302 && r.location === "dashboard.php", `${r.status} ${r.location}`);

const pages = {
  "dashboard.php": "Executive Dashboard",
  "bookings.php": "<title>",
  "enquiries.php": "<title>",
  "fleet.php": "<title>",
  "services.php": "<title>",
  "pricing.php": "<title>",
  "blogs.php": "<title>",
  "cms.php": "Website Pages Content Editor",
  "media.php": "<title>",
  "reviews.php": "<title>",
  "translations.php": "<title>",
  "seo.php": "<title>",
  "users.php": "<title>",
  "settings.php": "Portal Settings & Security",
};
for (const [page, marker] of Object.entries(pages)) {
  r = await request(`/admin/${page}`);
  check(`${page} 200`, r.status === 200 && r.body.includes(marker) && r.body.includes("tt-admin-shell"), `${r.status}`);
}

r = await request("/admin/cms.php?page=about.html", form({ action: "save_fields", page: "about.html", csrf: "bad" }));
check("cms rejects bad CSRF", r.body.includes("CSRF verification failed."));

r = await request("/admin/nope.php");
check("unknown admin script 404", r.status === 404);
r = await request("/admin/backups/x.bak");
check("admin/backups blocked", r.status === 403);

r = await request("/admin/login.php?logout=1");
check("logout redirects", r.status === 302 && r.location === "login.php");
r = await request("/admin/dashboard.php");
check("session cleared after logout", r.status === 302);

console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll admin checks passed");
process.exit(failures.length ? 1 : 0);
