// Verifies the running Next.js site against the original HTML and .htaccess behaviour.
// Usage: node scripts/check-site.mjs [baseUrl]   (default http://localhost:3000)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parse } from "node-html-parser";

const base = process.argv[2] ?? "http://localhost:3000";
const siteDir = path.resolve("content/site");
let failures = 0;

function fail(msg) {
  failures++;
  console.log("FAIL", msg);
}

async function req(p, init = {}) {
  return fetch(base + p, { redirect: "manual", ...init });
}

const expectations = [
  ["/", 200],
  ["/about", 200],
  ["/de/", 200],
  ["/de/booking", 200],
  ["/blog/vienna-tipping-guide", 200],
  ["/blog-vienna-tipping-guide", 200],
  ["/404", 404],
  ["/styles.css?v=120", 200],
  ["/app.js?v=53", 200],
  ["/assets/fontawesome/css/all.min.css?v=3", 200],
  ["/sitemap.xml", 200],
  ["/robots.txt", 200],
  ["/llms.txt", 200],
  ["/about.html", 301, "/about"],
  ["/booking-success.html?a=1&b=2", 301, "/booking-success?a=1&b=2"],
  ["/about/", 301, "/about"],
  ["/index.html", 301, "/"],
  ["/index.php", 301, "/"],
  ["/home", 301, "/"],
  ["/de", 301, "/de/"],
  ["/de/index.html", 301, "/de/"],
  ["/de/booking.html", 301, "/de/booking"],
  ["/blog.html", 301, "/blog"],
  ["/it/blog", 301, "/blog"],
  ["/blog-vienna-to-graz-by-car", 301, "/blog-how-to-get-from-vienna-to-graz-by-car"],
  ["/blog-vienna-to-graz-by-car.html", 301, "/blog-how-to-get-from-vienna-to-graz-by-car"],
  ["/blog/vienna-tipping-guide/", 301, "/blog/vienna-tipping-guide"],
  ["/this-page-does-not-exist", 404],
  ["/blog/not-a-real-post", 404],
  ["/payment/logs/bookings.log", 403],
];

for (const [p, status, location] of expectations) {
  const res = await req(p);
  if (res.status !== status) fail(`${p}: status ${res.status}, expected ${status}`);
  if (location) {
    const loc = res.headers.get("location") ?? "";
    const got = loc.startsWith("http") ? new URL(loc).pathname + new URL(loc).search : loc;
    if (got !== location) fail(`${p}: location ${loc}, expected ${location}`);
  }
}

// fetch() drops a custom Host header, so the canonical-host rules use node:http directly.
function rawGet(p, headers) {
  return new Promise((resolve, reject) => {
    http.get(base + p, { headers }, (res) => {
      res.resume();
      resolve({ status: res.statusCode, location: res.headers.location });
    }).on("error", reject);
  });
}
const www = await rawGet("/about?x=1", { host: "www.tourlytransfer.com" });
if (www.status !== 301 || www.location !== "https://tourlytransfer.com/about?x=1") {
  fail(`www redirect: ${www.status} ${www.location}`);
}
const insecure = await rawGet("/about", { host: "tourlytransfer.com", "x-forwarded-proto": "http" });
if (insecure.status !== 301 || insecure.location !== "https://tourlytransfer.com/about") {
  fail(`https redirect: ${insecure.status} ${insecure.location}`);
}
const notFound = await (await req("/this-page-does-not-exist")).text();
if (!notFound.includes(parse(fs.readFileSync(path.join(siteDir, "404.html"), "utf8")).querySelector("title").text)) {
  fail("404 page does not render 404.html");
}

function originalParts(raw) {
  const headEnd = raw.search(/<\/head\s*>/i);
  const afterHead = raw.indexOf(">", headEnd) + 1;
  const bodyOpen = /<body\b[^>]*>/i.exec(raw.slice(afterHead));
  const bodyStart = bodyOpen ? afterHead + bodyOpen.index + bodyOpen[0].length : afterHead;
  return { body: raw.slice(bodyStart, raw.toLowerCase().lastIndexOf("</body>")), head: parse(raw.slice(0, headEnd)) };
}

const files = [];
(function walk(d, rel = "") {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walk(path.join(d, e.name), rel + e.name + "/");
    else if (e.name.endsWith(".html")) files.push(rel + e.name);
  }
})(siteDir);

let checked = 0;
for (const file of files) {
  const url = file === "index.html" ? "/" : file.endsWith("/index.html") ? "/" + file.slice(0, -10) : "/" + file.slice(0, -5);
  // /404 is reserved by Next.js; the retired blog URL is 301-redirected by .htaccess even though its file exists.
  if (url === "/404" || url === "/blog-vienna-to-hallstatt-without-a-car-train-tour-or-private-driver") continue;
  const res = await req(url);
  if (res.status !== 200) {
    fail(`${url}: status ${res.status}`);
    continue;
  }
  const html = await res.text();
  const orig = originalParts(fs.readFileSync(path.join(siteDir, file), "utf8"));
  if (!html.includes(orig.body)) fail(`${url}: body differs from ${file}`);

  const page = parse(html);
  const title = orig.head.querySelector("title")?.text;
  if (page.querySelector("title")?.text !== title) fail(`${url}: title "${page.querySelector("title")?.text}" != "${title}"`);
  for (const sel of ['link[rel="canonical"]', 'meta[name="description"]', 'meta[name="robots"]', 'meta[property="og:image"]']) {
    const a = orig.head.querySelector(sel);
    const b = page.querySelector(sel);
    const attr = sel.startsWith("link") ? "href" : "content";
    if (a && b?.getAttribute(attr) !== a.getAttribute(attr)) fail(`${url}: ${sel} mismatch`);
  }
  const ld = orig.head.querySelectorAll('script[type="application/ld+json"]').length;
  const ldNew = page.querySelector("head").querySelectorAll('script[type="application/ld+json"]').length;
  if (ld !== ldNew) fail(`${url}: ${ldNew} JSON-LD blocks in head, expected ${ld}`);
  const alternates = orig.head.querySelectorAll('link[rel="alternate"]').length;
  if (page.querySelectorAll('head link[rel="alternate"]').length !== alternates) fail(`${url}: hreflang count mismatch`);
  checked++;
}

console.log(`Checked ${expectations.length + 3} routing rules and ${checked}/${files.length} pages. Failures: ${failures}`);
process.exit(failures ? 1 : 0);
