// Copies the original TourlyTransfer site into this Next.js project unchanged:
//   *.html (root + language folders) -> content/site/
//   static files (assets/, css, js, fonts, images, robots/sitemap/llms) -> public/
// Usage: node scripts/sync-site.mjs [path-to-original-site]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.resolve(process.argv[2] ?? path.join(root, "..", "tourlytransfer"));
const contentDir = path.join(root, "content", "site");
const publicDir = path.join(root, "public");

const LANG_DIRS = ["ar", "de", "es", "fr", "it", "zh"];
const STATIC_EXT = new Set([
  ".css", ".js", ".woff2", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".gif", ".avif", ".txt", ".xml",
]);

if (!fs.existsSync(path.join(source, "index.html"))) {
  console.error(`Original site not found at ${source}`);
  process.exit(1);
}

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

let pages = 0;
let assets = 0;

for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const ext = path.extname(entry.name).toLowerCase();
  const from = path.join(source, entry.name);
  if (ext === ".html") {
    copy(from, path.join(contentDir, entry.name));
    pages++;
  } else if (STATIC_EXT.has(ext)) {
    copy(from, path.join(publicDir, entry.name));
    assets++;
  }
}

for (const lang of LANG_DIRS) {
  const dir = path.join(source, lang);
  if (!fs.existsSync(dir)) continue;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
      copy(path.join(dir, entry.name), path.join(contentDir, lang, entry.name));
      pages++;
    }
  }
}

function copyTree(fromDir, toDir) {
  for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
    const from = path.join(fromDir, entry.name);
    const to = path.join(toDir, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile() && entry.name !== ".htaccess") {
      copy(from, to);
      assets++;
    }
  }
}
copyTree(path.join(source, "assets"), path.join(publicDir, "assets"));
copyTree(path.join(source, "admin", "assets"), path.join(publicDir, "admin", "assets"));

// Seed writable storage from the PHP site's data folders; existing runtime data is never overwritten.
const storageDir = process.env.STORAGE_DIR || path.join(root, "storage");
let seeded = 0;
for (const [from, to] of [
  [path.join(source, "admin", "data"), path.join(storageDir, "admin", "data")],
  [path.join(source, "payment", "logs"), path.join(storageDir, "payment", "logs")],
]) {
  if (!fs.existsSync(from)) continue;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const target = path.join(to, entry.name);
    if (entry.isFile() && !fs.existsSync(target)) {
      copy(path.join(from, entry.name), target);
      seeded++;
    }
  }
}

console.log(`Synced ${pages} pages -> content/site and ${assets} static files -> public from ${source}; seeded ${seeded} storage files`);
