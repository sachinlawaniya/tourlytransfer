/**
 * TourlyTransfer Blog CMS Helper (admin/includes/blog_helper.php)
 * Handles reading, parsing, creating, and updating blog articles
 * Connected to Hostinger MariaDB with Automatic Static File Cache
 */
import fs from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import type { AdminContext, PhpArray } from "./context";
import { str } from "./context";
import { adminDb, named } from "./db";
import { ADMIN_BACKUP_DIR, ensureDir, readFileOrNull, sitePath, siteRootHtmlFiles, writeFileSafe } from "./paths";
import { asciiLower, e, htmlEntityDecode, htmlspecialchars, jsonEncode, phpDate, phpEmpty, phpInt, phpStrtotime, phpString, phpTrim, stripTags, time } from "./php";

export type BlogSummary = {
  file: string;
  slug: string;
  title: string;
  meta_title: string;
  meta_desc: string;
  category: string;
  read_time: string;
  image: string;
  author: string;
  date: string | null;
  mtime: number;
};

export type BlogDetails = {
  file: string;
  slug: string;
  title: string;
  meta_title: string;
  meta_desc: string;
  focus_keyword: string;
  category: string;
  read_time: string;
  image: string;
  image_alt: string;
  author: string;
  date: string | null;
  content: string;
  schema_json: string;
};

export type BlogSaveResult = { success: boolean; error?: string; slug?: string; file?: string; sync_error?: string };
export type BlogHubSyncResult = { success: boolean; error?: string; count?: number };

export type BlogCardData = {
  slug?: string;
  title?: string;
  desc?: string;
  category?: string;
  read_time?: string;
  image?: string;
  date?: string | null;
};

type Row = Record<string, unknown>;

/** PHP's `$a ?: $b` */
const or = (value: unknown, fallback: string): string => (phpEmpty(value) ? fallback : phpString(value));
/** PHP's `$a ?? $b` */
const nn = (value: unknown, fallback: string): string => (value === undefined || value === null ? fallback : phpString(value));

/** PCRE's \s outside UTF mode: space, \t, \n, \v, \f, \r. */
const WS = "[ \\t\\n\\v\\f\\r]";

/** preg_quote($s, '/') */
export function pregQuote(value: string): string {
  return value.replace(/[.\\+*?[^\]$(){}=!<>|:\-#/]/g, "\\$&").replace(/\0/g, "\\000");
}

/** Reads a PHP replacement backreference (\1, $1, \12, ${1}) at `i`, as php_pcre.c's preg_get_backref() does. */
function getBackref(rep: string, i: number): { n: number; next: number } | null {
  if (i + 1 >= rep.length) return null;
  let walk = i;
  let inBrace = false;
  if (rep[walk] === "$" && rep[walk + 1] === "{") {
    inBrace = true;
    walk++;
  }
  walk++;
  const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";
  if (!isDigit(rep[walk])) return null;
  let n = rep.charCodeAt(walk) - 48;
  walk++;
  if (isDigit(rep[walk])) {
    n = n * 10 + rep.charCodeAt(walk) - 48;
    walk++;
  }
  if (inBrace) {
    if (rep[walk] !== "}") return null;
    walk++;
  }
  return { n, next: walk };
}

/** Expands a preg_replace() replacement string against one match. */
function expandReplacement(rep: string, groups: (string | undefined)[]): string {
  let out = "";
  let last = "";
  let i = 0;
  while (i < rep.length) {
    const c = rep[i];
    if (c === "\\" || c === "$") {
      if (last === "\\") {
        out = out.slice(0, -1) + c;
        i++;
        last = "";
        continue;
      }
      const ref = getBackref(rep, i);
      if (ref) {
        out += groups[ref.n] ?? "";
        i = ref.next;
        continue;
      }
    }
    out += c;
    last = c;
    i++;
  }
  return out;
}

/** preg_replace($pattern, $replacement, $subject, $limit) with PHP's replacement-string semantics. */
export function pregReplace(re: RegExp, replacement: string, subject: string, limit = -1): string {
  const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  let count = 0;
  return subject.replace(global, (...args: unknown[]) => {
    const match = args[0] as string;
    if (limit >= 0 && count >= limit) return match;
    count++;
    const offsetIndex = args.findIndex((a, idx) => idx > 0 && typeof a === "number");
    const groups = args.slice(0, offsetIndex) as (string | undefined)[];
    return expandReplacement(replacement, groups);
  });
}

/** strtoupper() (ASCII only, PHP 8.2+) */
function asciiUpper(value: string): string {
  return value.replace(/[a-z]/g, (c) => c.toUpperCase());
}

/** html_entity_decode($s, ENT_QUOTES, 'UTF-8'): HTML 4.01 table, so "&apos;" is left as-is. */
function htmlEntityDecode401(value: string): string {
  return value.split("&apos;").map(htmlEntityDecode).join("&apos;");
}

/** json_encode() with JSON_UNESCAPED_UNICODE still escapes U+2028/U+2029 (no JSON_UNESCAPED_LINE_TERMINATORS). */
function jsonEncodeUnicode(value: unknown, pretty: boolean): string {
  return jsonEncode(value, { pretty, unescapedSlashes: true, unescapedUnicode: true }).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

/** json_decode($s, true) turns empty objects into empty PHP arrays, which json_encode prints as []. */
function phpAssoc(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(phpAssoc);
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return [];
    if (keys.every((k, i) => k === String(i))) return keys.map((k) => phpAssoc((value as Row)[k]));
    return Object.fromEntries(keys.map((k) => [k, phpAssoc((value as Row)[k])]));
  }
  return value;
}

/** @json_decode($s, true) — null on invalid JSON. */
function jsonDecodeAssoc(raw: string): unknown {
  try {
    return phpAssoc(JSON.parse(raw));
  } catch {
    return null;
  }
}

function filemtime(file: string): number {
  return Math.floor(fs.statSync(file).mtimeMs / 1000);
}

function isFile(file: string): boolean {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

/** glob(SITE_ROOT_DIR . '/blog-*.html') */
function globBlogFiles(): string[] {
  try {
    return siteRootHtmlFiles().filter((f) => {
      const name = path.basename(f);
      return name.startsWith("blog-") && name.endsWith(".html");
    });
  } catch {
    return [];
  }
}

/** @mkdir($backupDir, 0755, true) */
function ensureBackupDir(): void {
  try {
    if (!fs.existsSync(ADMIN_BACKUP_DIR)) ensureDir(ADMIN_BACKUP_DIR);
  } catch {
    // @mkdir
  }
}

/** @copy() */
function copySilently(from: string, to: string): void {
  try {
    fs.copyFileSync(from, to);
  } catch {
    // @copy
  }
}

/** The category / read-time pair from the hero subtitle span ("Category &middot; 5 min read"). */
function extractCategoryReadTime(html: string): { category: string; readTime: string } {
  let category = "Travel Guides";
  let readTime = "5 min read";
  const m = html.match(/<span[^>]*class="[^"]*hero-subtitle[^"]*"[^>]*>([^\n]*?)<\/span>/i);
  if (m) {
    const parts = m[1].split("&middot;");
    if (parts.length >= 2) {
      category = phpTrim(stripTags(parts[0]));
      readTime = phpTrim(stripTags(parts[1]));
    } else {
      category = phpTrim(stripTags(m[1]));
    }
  }
  return { category, readTime };
}

const HERO_TITLE_RE = /<section[^>]*class="[^"]*subpage-hero[^"]*"[^>]*>[\s\S]*?<h1>([^\n]*?)<\/h1>/i;
const TITLE_RE = /<title>([^\n]*?)<\/title>/i;
const META_DESC_RE = /<meta[^>]+name="description"[^>]+content="([^"]*)"/i;
const OG_IMAGE_RE = /<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i;
const META_AUTHOR_RE = /<meta[^>]+name="author"[^>]+content="([^"]*)"/i;
const DATE_PUBLISHED_RE = new RegExp(`"datePublished":${WS}*"([^"]+)"`, "i");

/**
 * Lists all blogs: Queries Hostinger MariaDB first, with automatic fallback to static files
 */
export async function listAllBlogs(ctx: AdminContext): Promise<BlogSummary[]> {
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.query<RowDataPacket[]>("SELECT * FROM `blog_posts` WHERE `status` = 'PUBLISHED' ORDER BY `publish_date` DESC, `id` DESC");
      if (rows.length) {
        const blogs: BlogSummary[] = [];
        for (const r of rows as Row[]) {
          const slugClean = phpString(r.slug);
          const fullSlug = "blog-" + slugClean;
          blogs.push({
            file: fullSlug + ".html",
            slug: fullSlug,
            title: phpString(r.title),
            meta_title: or(r.meta_title, phpString(r.title)),
            meta_desc: or(r.meta_desc, ""),
            category: or(r.category, "Travel Guides"),
            read_time: or(r.read_time, "5 min read"),
            image: or(r.featured_image, "assets/hero_bg_driver_visible.jpg"),
            author: or(r.author, "TourlyTransfer Concierge"),
            date: r.publish_date === undefined || r.publish_date === null ? null : phpString(r.publish_date),
            mtime: phpStrtotime(r.updated_at ?? r.created_at) || time(),
          });
        }
        return blogs;
      }
    } catch (error) {
      console.error("[Blog Helper] DB list error: " + (error as Error).message);
    }
  }

  // Fallback: Scan local HTML files
  const files = globBlogFiles();
  const blogs: BlogSummary[] = [];

  if (!files.length) return [];

  for (const filePath of files) {
    const file = path.basename(filePath);
    if (!/^blog-[a-z0-9-]+\.html$/.test(file)) continue;

    const html = readFileOrNull(filePath);
    if (html === null) continue;

    const slug = file.slice(0, -5);

    // Extract title
    let title = slug;
    let m: RegExpMatchArray | null;
    if ((m = html.match(HERO_TITLE_RE))) {
      title = phpTrim(stripTags(m[1]), " .\t\n\r\0\x0B");
    } else if ((m = html.match(TITLE_RE))) {
      const t = m[1].split("|")[0];
      title = phpTrim(t);
    }

    // Extract meta title & description
    let metaTitle = "";
    if ((m = html.match(TITLE_RE))) {
      metaTitle = phpTrim(m[1]);
    }

    let metaDesc = "";
    if ((m = html.match(META_DESC_RE))) {
      metaDesc = htmlEntityDecode401(m[1]);
    }

    // Extract category & read time
    const { category, readTime } = extractCategoryReadTime(html);

    // Extract featured image
    let image = "assets/hero_bg_driver_visible.jpg";
    if ((m = html.match(OG_IMAGE_RE))) {
      image = m[1].split("https://tourlytransfer.com/").join("");
    } else if ((m = html.match(/<img[^>]+class="[^"]*article-featured-image[^"]*"[^>]+src="([^"]*)"/i))) {
      image = m[1];
    }

    // Extract author
    let author = "TourlyTransfer Concierge";
    if ((m = html.match(META_AUTHOR_RE))) {
      author = m[1];
    }

    // Extract publish date
    let datePublished = "";
    if ((m = html.match(DATE_PUBLISHED_RE))) {
      const parsedTime = phpStrtotime(m[1]);
      if (parsedTime) datePublished = phpDate("Y-m-d", parsedTime);
    }
    if (
      !datePublished &&
      (m = html.match(
        new RegExp(`(?:Published on|Published)<\\/span>${WS}*<span[^>]*class="[^"]*author-meta-value[^"]*"[^>]*>([^<]+)<\\/span>`, "i"),
      ))
    ) {
      const parsedTime = phpStrtotime(phpTrim(m[1]));
      if (parsedTime) datePublished = phpDate("Y-m-d", parsedTime);
    }
    if (!datePublished && (m = html.match(new RegExp(`fa-calendar-alt[^"]*"[^>]*><\\/i>${WS}*([^<]+)<\\/span>`, "i")))) {
      const parsedTime = phpStrtotime(phpTrim(m[1]));
      if (parsedTime) datePublished = phpDate("Y-m-d", parsedTime);
    }
    if (!datePublished || datePublished === "1970-01-01") {
      datePublished = phpDate("Y-m-d", filemtime(filePath));
    }

    blogs.push({
      file,
      slug,
      title,
      meta_title: metaTitle,
      meta_desc: metaDesc,
      category,
      read_time: readTime,
      image,
      author,
      date: datePublished,
      mtime: filemtime(filePath),
    });
  }

  // Sort newest date first, then newest modified file time first
  blogs.sort((a, b) => {
    const timeA = phpStrtotime(a.date ?? "1970-01-01") || 0;
    const timeB = phpStrtotime(b.date ?? "1970-01-01") || 0;
    if (timeA !== timeB) {
      return timeB - timeA; // Newest date published first
    }
    return (b.mtime ?? 0) - (a.mtime ?? 0); // Newest file edit first
  });

  return blogs;
}

/**
 * Gets full article details for editor: Queries Hostinger MariaDB first, with file fallback
 */
export async function getBlogDetails(ctx: AdminContext, slug: string): Promise<BlogDetails | null> {
  const slugClean = slug.replace(/^blog-/, "");
  const fullSlug = "blog-" + slugClean;

  // 1. Try fetching from Hostinger MariaDB
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      const [rows] = await pdo.execute<RowDataPacket[]>(
        "SELECT * FROM `blog_posts` WHERE `slug` = :slugClean OR `slug` = :fullSlug LIMIT 1",
        named({ ":slugClean": slugClean, ":fullSlug": fullSlug }),
      );
      const row = (rows as Row[])[0];
      if (row) {
        return {
          file: fullSlug + ".html",
          slug: fullSlug,
          title: phpString(row.title),
          meta_title: or(row.meta_title, phpString(row.title) + " | TourlyTransfer"),
          meta_desc: or(row.meta_desc, ""),
          focus_keyword: or(row.focus_keyword, ""),
          category: or(row.category, "Travel Guides"),
          read_time: or(row.read_time, "5 min read"),
          image: or(row.featured_image, "assets/hero_bg_driver_visible.jpg"),
          image_alt: or(row.featured_image_alt, phpString(row.title)),
          author: or(row.author, "TourlyTransfer Concierge"),
          date: row.publish_date === undefined || row.publish_date === null ? null : phpString(row.publish_date),
          content: or(row.content, ""),
          schema_json: or(row.schema_json, ""),
        };
      }
    } catch (error) {
      console.error("[Blog Helper] DB get_blog_details error: " + (error as Error).message);
    }
  }

  // 2. Fallback: Parse static HTML file
  let file = fullSlug + ".html";
  let filePath = sitePath(file);
  if (!isFile(filePath)) {
    file = slug + ".html";
    filePath = sitePath(file);
    if (!isFile(filePath)) return null;
  }

  const html = readFileOrNull(filePath);
  if (html === null) return null;

  let m: RegExpMatchArray | null;

  // Extract title
  let title = slugClean;
  if ((m = html.match(HERO_TITLE_RE))) {
    title = phpTrim(stripTags(m[1]), " .\t\n\r\0\x0B");
  }

  // Meta title & description
  let metaTitle = "";
  if ((m = html.match(TITLE_RE))) {
    metaTitle = phpTrim(m[1]);
  }
  let metaDesc = "";
  if ((m = html.match(META_DESC_RE))) {
    metaDesc = htmlEntityDecode401(m[1]);
  }

  // Focus Keyword
  let focusKeyword = "";
  if ((m = html.match(/<meta[^>]+name="keywords"[^>]+content="([^"]*)"/i))) {
    focusKeyword = htmlEntityDecode401(m[1]);
  }

  // Category & read time
  const { category, readTime } = extractCategoryReadTime(html);

  // Image & Alt
  let image = "assets/hero_bg_driver_visible.jpg";
  if ((m = html.match(OG_IMAGE_RE))) {
    image = m[1].split("https://tourlytransfer.com/").join("");
  }
  let imageAlt = title;
  if ((m = html.match(/<img[^>]+class="[^"]*article-featured-image[^"]*"[^>]+alt="([^"]*)"/i))) {
    imageAlt = htmlEntityDecode401(m[1]);
  }

  // Author
  let author = "TourlyTransfer Concierge";
  if ((m = html.match(META_AUTHOR_RE))) {
    author = m[1];
  }

  // Publish Date
  let datePublished = phpDate("Y-m-d", filemtime(filePath));
  if ((m = html.match(DATE_PUBLISHED_RE))) {
    datePublished = m[1];
  }

  // Body content
  let content = "";
  if ((m = html.match(new RegExp(`<div[^>]*class="[^"]*article-body[^"]*"[^>]*>([\\s\\S]*?)<\\/div>${WS}*<\\/section>`, "i")))) {
    let inner = m[1];
    inner = inner.replace(new RegExp(`<div[^>]*class="[^"]*blog-lang-bar[^"]*"[^>]*>[\\s\\S]*?<\\/div>${WS}*<\\/div>`, "gi"), "");
    inner = inner.replace(/<img[^>]*class="[^"]*article-featured-image[^"]*"[^>]*>/gi, "");
    let matchContent: RegExpMatchArray | null;
    if ((matchContent = inner.match(/^([\s\S]*?)(?:<div[^>]*class="[^"]*author-bio-card[^"]*")/i))) {
      content = phpTrim(matchContent[1]);
    } else {
      inner = inner.replace(/<div[^>]*class="[^"]*author-bio-card[^"]*"[^>]*>[\s\S]*$/gi, "");
      inner = inner.replace(new RegExp(`<div[^>]*style="[^"]*border-top:${WS}*1px[^"]*"[^>]*>[\\s\\S]*$`, "gi"), "");
      content = phpTrim(inner);
    }
  }

  // Extract Schema JSON-LD
  let schemaJson = "";
  const schemaMatches = [...html.matchAll(new RegExp(`<script${WS}+type="application\\/ld\\+json"[^>]*>([\\s\\S]*?)<\\/script>`, "gi"))];
  for (const sm of schemaMatches) {
    const trimmed = phpTrim(sm[1]);
    const parsed = jsonDecodeAssoc(trimmed);
    if (parsed !== null && typeof parsed === "object") {
      const type = Array.isArray(parsed) ? "" : ((parsed as Row)["@type"] ?? "");
      if (type !== "BreadcrumbList") {
        schemaJson = jsonEncodeUnicode(parsed, true);
        break;
      }
    }
  }

  return {
    file,
    slug: fullSlug,
    title,
    meta_title: metaTitle,
    meta_desc: metaDesc,
    focus_keyword: focusKeyword,
    category,
    read_time: readTime,
    image,
    image_alt: imageAlt,
    author,
    date: datePublished,
    content,
    schema_json: schemaJson,
  };
}

/**
 * Saves article into Hostinger MariaDB AND generates production static HTML cache
 */
export async function saveBlogArticle(ctx: AdminContext, p: PhpArray): Promise<BlogSaveResult> {
  const title = phpTrim(str(p, "title"));
  const slugInput = phpTrim(str(p, "slug"));
  let slugClean = slugInput.replace(/^blog-/, "");
  slugClean = asciiLower(slugClean).replace(/[^a-z0-9-]+/g, "-");
  slugClean = phpTrim(slugClean, "-");

  if (slugClean === "") {
    slugClean = asciiLower(title).replace(/[^a-z0-9-]+/g, "-");
    slugClean = phpTrim(slugClean, "-");
  }

  if (title === "" || slugClean === "") {
    return { success: false, error: "Article title and slug are required." };
  }

  const fullSlug = "blog-" + slugClean;
  const fileName = fullSlug + ".html";
  const filePath = sitePath(fileName);

  const category = phpTrim(str(p, "category", "Travel Guides"));
  const author = phpTrim(str(p, "author", "TourlyTransfer Concierge"));
  const readTime = phpTrim(str(p, "read_time", "5 min read"));
  const desc = phpTrim(str(p, "meta_desc_seo", str(p, "meta_desc")));
  const metaTitle = phpTrim(str(p, "meta_title", title + " | TourlyTransfer"));
  const focusKeyword = phpTrim(str(p, "focus_keyword"));
  const image = phpTrim(str(p, "image", "assets/hero_bg_driver_visible.jpg"));
  const imageAlt = phpTrim(str(p, "image_alt", title));
  const content = phpTrim(str(p, "content"));
  const publishDate = !phpEmpty(p.publish_date) ? phpTrim(str(p, "publish_date")) : phpDate("Y-m-d");
  const statusUpper = asciiUpper(str(p, "status"));
  const status = !phpEmpty(p.status) && ["PUBLISHED", "DRAFT"].includes(statusUpper) ? statusUpper : "PUBLISHED";

  // Backup existing file if editing
  ensureBackupDir();
  if (isFile(filePath)) {
    copySilently(filePath, path.join(ADMIN_BACKUP_DIR, fileName + "." + phpDate("Ymd-His") + ".bak"));
  }

  // Pull header, css, js, and footer from blog.html live
  const hubFile = sitePath("blog.html");
  const tpl = isFile(hubFile) ? (readFileOrNull(hubFile) ?? "") : "";

  const mHeader = tpl.match(/<header>[\s\S]*?<\/header>/);
  const mCss = tpl.match(/<link rel="stylesheet" href="styles\.css\?v=\d+">/);
  const mJs = tpl.match(/<script src="app\.js\?v=\d+"><\/script>/);
  const mFooter = tpl.match(
    new RegExp(`(?:<!-- Premium Footer -->${WS}*)?<footer>[\\s\\S]*?<\\/footer>(?:${WS}*<!-- Floating WhatsApp Button -->${WS}*<a[\\s\\S]*?<\\/a>)?`, "i"),
  );

  const headerHtml = mHeader?.[0] ?? '<header><div class="nav-container"><a href="/" class="logo">Tourly<span>Transfer</span></a></div></header>';
  const cssTag = mCss?.[0] ?? '<link rel="stylesheet" href="styles.css?v=120">';
  const jsTag = mJs?.[0] ?? '<script src="app.js?v=53"></script>';
  const footerHtml = mFooter?.[0] ?? '<footer><div class="footer-grid"><div class="footer-col"><p>&copy; TourlyTransfer</p></div></div></footer>';

  const today = phpDate("Y-m-d");
  const ldHeadline = jsonEncode(title, { unescapedSlashes: true });
  const cleanUrl = "https://tourlytransfer.com/" + fullSlug;
  const ldUrl = jsonEncode(cleanUrl);
  const titleEsc = e(title);
  const descEsc = e(desc);
  const metaTitleEsc = e(metaTitle);
  const imgSrc = e(image);
  const imgAltEsc = e(imageAlt);

  // Prepare Schema JSON-LD
  const customSchemaRaw = phpTrim(str(p, "schema_json"));
  let schemaToSave = "";
  let blogPostingScript: string;
  if (!phpEmpty(customSchemaRaw)) {
    const decoded = jsonDecodeAssoc(customSchemaRaw);
    if (decoded === null) {
      return { success: false, error: "The Schema Markup JSON-LD is not valid JSON. Please check JSON syntax in Step 4 (SEO & Google SERP)." };
    }
    schemaToSave = jsonEncodeUnicode(decoded, true);
    blogPostingScript = '  <script type="application/ld+json">\n  ' + schemaToSave.split("\n").join("\n  ") + "\n  </script>";
  } else {
    const defaultSchema = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      description: desc,
      image: "https://tourlytransfer.com/" + imgSrc,
      author: {
        "@type": "Person",
        name: author,
      },
      publisher: {
        "@type": "Organization",
        name: "TourlyTransfer",
      },
      datePublished: publishDate,
      dateModified: today,
      mainEntityOfPage: cleanUrl,
    };
    schemaToSave = jsonEncodeUnicode(defaultSchema, true);
    blogPostingScript = '  <script type="application/ld+json">\n  ' + jsonEncodeUnicode(defaultSchema, false) + "\n  </script>";
  }

  // 1. Save or Update in Hostinger MariaDB
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      await pdo.execute(
        `
                INSERT INTO \`blog_posts\` (
                    \`slug\`, \`title\`, \`meta_title\`, \`meta_desc\`, \`focus_keyword\`,
                    \`category\`, \`author\`, \`read_time\`, \`featured_image\`, \`featured_image_alt\`,
                    \`content\`, \`schema_json\`, \`status\`, \`publish_date\`, \`created_at\`, \`updated_at\`
                ) VALUES (
                    :slug, :title, :meta_title, :meta_desc, :focus_keyword,
                    :category, :author, :read_time, :featured_image, :featured_image_alt,
                    :content, :schema_json, :status, :publish_date, NOW(), NOW()
                )
                ON DUPLICATE KEY UPDATE
                    \`title\` = VALUES(\`title\`),
                    \`meta_title\` = VALUES(\`meta_title\`),
                    \`meta_desc\` = VALUES(\`meta_desc\`),
                    \`focus_keyword\` = VALUES(\`focus_keyword\`),
                    \`category\` = VALUES(\`category\`),
                    \`author\` = VALUES(\`author\`),
                    \`read_time\` = VALUES(\`read_time\`),
                    \`featured_image\` = VALUES(\`featured_image\`),
                    \`featured_image_alt\` = VALUES(\`featured_image_alt\`),
                    \`content\` = VALUES(\`content\`),
                    \`schema_json\` = VALUES(\`schema_json\`),
                    \`status\` = VALUES(\`status\`),
                    \`publish_date\` = VALUES(\`publish_date\`),
                    \`updated_at\` = NOW()
            `,
        named({
          ":slug": slugClean,
          ":title": title,
          ":meta_title": metaTitle,
          ":meta_desc": desc,
          ":focus_keyword": focusKeyword,
          ":category": category,
          ":author": author,
          ":read_time": readTime,
          ":featured_image": image,
          ":featured_image_alt": imageAlt,
          ":content": content,
          ":schema_json": schemaToSave,
          ":status": status,
          ":publish_date": publishDate,
        }),
      );
    } catch (error) {
      console.error("[Blog Helper] DB save error: " + (error as Error).message);
    }
  }

  // 2. Generate and write static HTML file cache
  const html =
    "<!DOCTYPE html>" + "\n"
    + '<html lang="en">' + "\n"
    + "<head>" + "\n"
    + '  <meta charset="UTF-8">' + "\n"
    + '  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5, viewport-fit=cover">' + "\n"
    + '  <meta name="description" content="' + descEsc + '">' + "\n"
    + (!phpEmpty(focusKeyword) ? '  <meta name="keywords" content="' + e(focusKeyword) + '">' + "\n" : "")
    + "  <title>" + metaTitleEsc + "</title>" + "\n"
    + '  <meta name="title" content="' + metaTitleEsc + '">' + "\n"
    + '  <meta property="og:title" content="' + metaTitleEsc + '">' + "\n"
    + '  <meta property="og:description" content="' + descEsc + '">' + "\n"
    + '  <meta name="twitter:title" content="' + metaTitleEsc + '">' + "\n"
    + '  <meta name="twitter:description" content="' + descEsc + '">' + "\n"
    + '  <meta property="og:type" content="article">' + "\n"
    + '  <meta property="og:url" content="' + cleanUrl + '">' + "\n"
    + '  <meta property="og:image" content="https://tourlytransfer.com/' + imgSrc + '">' + "\n"
    + '  <meta name="twitter:card" content="summary_large_image">' + "\n"
    + '  <meta name="author" content="' + htmlspecialchars(author) + '">' + "\n"
    + '  <link rel="canonical" href="' + cleanUrl + '">' + "\n"
    + '  <link rel="icon" type="image/svg+xml" href="assets/favicon.svg">' + "\n\n"
    + blogPostingScript + "\n\n"
    + "  <!-- Fonts -->" + "\n"
    + '  <link rel="preconnect" href="https://fonts.googleapis.com">' + "\n"
    + '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' + "\n"
    + '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400&amp;family=Inter:wght@300;400;500;600;700&amp;display=swap">' + "\n\n"
    + "  <!-- CSS Stylesheet -->" + "\n"
    + "  " + cssTag + "\n"
    + '  <script type="application/ld+json">' + "\n"
    + '  {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://tourlytransfer.com/"},{"@type":"ListItem","position":2,"name":"Blog","item":"https://tourlytransfer.com/blog"},{"@type":"ListItem","position":3,"name":' + ldHeadline + ',"item":' + ldUrl + "}]}" + "\n"
    + "  </script>" + "\n"
    + "</head>" + "\n"
    + "<body>" + "\n\n"
    + "  " + headerHtml + "\n\n"
    + '  <nav class="breadcrumbs" aria-label="Breadcrumb">' + "\n"
    + '    <a href="/">Home</a>' + "\n"
    + '    <span class="crumb-sep">&rsaquo;</span>' + "\n"
    + '    <a href="blog">Blog</a>' + "\n"
    + '    <span class="crumb-sep">&rsaquo;</span>' + "\n"
    + '    <span aria-current="page">' + titleEsc + "</span>" + "\n"
    + "  </nav>" + "\n\n"
    + '  <section class="subpage-hero">' + "\n"
    + '    <span class="hero-subtitle">' + htmlspecialchars(category) + " &middot; " + htmlspecialchars(readTime) + "</span>" + "\n"
    + "    <h1>" + titleEsc + "</h1>" + "\n"
    + "    <p>" + descEsc + "</p>" + "\n"
    + "  </section>" + "\n\n"
    + '  <section class="section" style="padding-top: 2rem;">' + "\n"
    + '    <div class="article-body" style="max-width: 760px; margin: 0 auto; padding: 0 1.5rem;">' + "\n"
    + (!phpEmpty(image) ? '      <img src="' + imgSrc + '" alt="' + imgAltEsc + '" class="article-featured-image">' + "\n" : "")
    + "      " + content + "\n"
    + '      <div style="margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid #e2e8f0;">' + "\n"
    + '        <a href="blog" class="button-secondary button" style="display: inline-flex; align-items: center; gap: 0.5rem; text-decoration: none; font-weight: 500;">&larr; Back to Blog Overview</a>' + "\n"
    + "      </div>" + "\n"
    + "    </div>" + "\n"
    + "  </section>" + "\n\n"
    + "  " + footerHtml + "\n"
    + "  " + jsTag + "\n"
    + "</body>" + "\n"
    + "</html>";

  if (!writeFileSafe(filePath, html)) {
    return { success: false, error: "Failed writing file to disk. Check file permissions." };
  }

  try {
    const now = new Date();
    fs.utimesSync(filePath, now, now);
  } catch {
    // @touch
  }

  // Rebuild the hub from all published posts so edits, drafts, and publish
  // dates cannot leave the static listing out of sync.
  const hubSync = await syncAllBlogsToHub(ctx);
  if (!hubSync.success) {
    const syncError = hubSync.error ?? "Unknown blog hub sync error.";
    console.error(`[Blog Helper] Blog hub sync failed after saving ${fullSlug}: ` + syncError);
    return {
      success: true,
      slug: fullSlug,
      file: fileName,
      sync_error: syncError,
    };
  }

  return { success: true, slug: fullSlug, file: fileName };
}

/**
 * Deletes an article from Hostinger MariaDB, removes file, and cleans blog.html & sitemap.xml
 */
export async function deleteBlogArticle(ctx: AdminContext, slug: string): Promise<boolean> {
  const slugClean = slug.replace(/^blog-/, "");
  const fullSlug = "blog-" + slugClean;
  const fileName = fullSlug + ".html";
  const filePath = sitePath(fileName);

  // 1. Delete from Hostinger MariaDB
  const pdo = await adminDb(ctx);
  if (pdo) {
    try {
      await pdo.execute("DELETE FROM `blog_posts` WHERE `slug` = :slugClean OR `slug` = :fullSlug", named({ ":slugClean": slugClean, ":fullSlug": fullSlug }));
    } catch (error) {
      console.error("[Blog Helper] DB delete error: " + (error as Error).message);
    }
  }

  // 2. Remove file if exists (with backup)
  if (isFile(filePath)) {
    ensureBackupDir();
    copySilently(filePath, path.join(ADMIN_BACKUP_DIR, fileName + "." + phpDate("Ymd-His") + ".deleted.bak"));
    try {
      fs.unlinkSync(filePath);
    } catch {
      // @unlink
    }
  }

  // 3. Clean up blog.html and sitemap.xml
  removeBlogCardFromHub(fullSlug);
  removeBlogFromSitemap(fullSlug);

  return true;
}

/**
 * Builds standard card HTML for blog.html
 */
export function buildBlogCardHtml(data: BlogCardData): string {
  const slugClean = (data.slug ?? "").replace(/^blog-/, "");
  const title = htmlspecialchars(htmlEntityDecode401(data.title ?? ""));
  const desc = htmlspecialchars(htmlEntityDecode401(data.desc ?? ""));
  const category = asciiUpper(htmlspecialchars(htmlEntityDecode401(data.category ?? "TRAVEL GUIDE")));
  const readTime = htmlspecialchars(data.read_time ?? "5 min read");
  const image = htmlspecialchars(data.image ?? "assets/hero_bg_driver_visible.jpg");

  // Format publish date: "Nov 17, 2026"
  const rawDate = data.date ?? "";
  const ts = !phpEmpty(rawDate) ? phpStrtotime(rawDate) : time();
  const formattedDate = ts ? phpDate("M j, Y", ts) : phpDate("M j, Y");
  const isoDate = ts ? phpDate("Y-m-d", ts) : phpDate("Y-m-d");

  // Extract reading minutes
  const mRead = readTime.match(/(\d+)/);
  const readMinutes = mRead && !phpEmpty(mRead[1]) ? phpInt(mRead[1]) : 5;

  return '      <article class="card" data-slug="blog-' + htmlspecialchars(slugClean) + '" data-category="' + htmlspecialchars(category) + '" data-date="' + isoDate + '" data-readtime="' + readMinutes + '">' + "\n"
    + '        <a href="blog-' + htmlspecialchars(slugClean) + '.html" class="card-link" aria-label="Read full article: ' + title + '">' + "\n"
    + '          <div class="card-image-wrap">' + "\n"
    + '            <img src="' + image + '" alt="' + title + '" class="card-image" loading="lazy">' + "\n"
    + '            <span class="card-badge">' + category + "</span>" + "\n"
    + "          </div>" + "\n"
    + '          <div class="card-content">' + "\n"
    + '            <span class="card-category"><i class="far fa-calendar-alt"></i> <time datetime="' + isoDate + '">' + formattedDate + "</time> &middot; " + readTime + "</span>" + "\n"
    + '            <h2 class="card-title">' + title + "</h2>" + "\n"
    + '            <p class="card-excerpt">' + desc + "</p>" + "\n"
    + '            <span class="read-more">Read Guide <i class="fas fa-arrow-right"></i></span>' + "\n"
    + "          </div>" + "\n"
    + "        </a>" + "\n"
    + "      </article>";
}

/** The two patterns that find a blog card in blog.html: by data-slug, then by href="blog-<slug>.html". */
function cardPatterns(slugClean: string): [RegExp, RegExp] {
  const fullSlug = "blog-" + slugClean;
  return [
    new RegExp(`${WS}*<article[^>]*data-slug=["']${pregQuote(fullSlug)}["'][\\s\\S]*?<\\/article>`, "i"),
    new RegExp(`${WS}*<article[^>]*>[\\s\\S]*?href=["']blog-${pregQuote(slugClean)}\\.html["'][\\s\\S]*?<\\/article>`, "i"),
  ];
}

/**
 * Inserts or updates an individual blog card in blog.html
 */
export function syncBlogCardToHub(data: BlogCardData): boolean {
  const hubFile = sitePath("blog.html");
  if (!isFile(hubFile)) return false;

  const content = readFileOrNull(hubFile);
  if (content === null) return false;

  const slugClean = (data.slug ?? "").replace(/^blog-/, "");
  const newCardHtml = buildBlogCardHtml(data);

  // Check if card with this slug already exists
  const [existingPattern, fallbackPattern] = cardPatterns(slugClean);
  let updated: string;
  if (existingPattern.test(content)) {
    updated = pregReplace(existingPattern, "\n" + newCardHtml, content, 1);
  } else {
    // Fallback check by href="blog-<slug>.html"
    if (fallbackPattern.test(content)) {
      updated = pregReplace(fallbackPattern, "\n" + newCardHtml, content, 1);
    } else {
      // Prepend new card right after <div class="cards-grid">
      const gridPattern = new RegExp(`(<div${WS}+class=["']cards-grid["'][^>]*>)`, "i");
      if (gridPattern.test(content)) {
        updated = pregReplace(gridPattern, "$1\n" + newCardHtml, content, 1);
      } else {
        return false;
      }
    }
  }

  return writeFileSafe(hubFile, updated);
}

/**
 * Removes a deleted blog card from blog.html
 */
export function removeBlogCardFromHub(slug: string): boolean {
  const hubFile = sitePath("blog.html");
  if (!isFile(hubFile)) return false;

  const content = readFileOrNull(hubFile);
  if (content === null) return false;

  const slugClean = slug.replace(/^blog-/, "");

  let updated = content;
  for (const pattern of cardPatterns(slugClean)) {
    updated = pregReplace(pattern, "", updated);
  }
  return writeFileSafe(hubFile, updated);
}

/**
 * Syncs blog URL into sitemap.xml
 */
export function syncBlogToSitemap(slug: string): boolean {
  const sitemapFile = sitePath("sitemap.xml");
  if (!isFile(sitemapFile)) return false;

  const xmlContent = readFileOrNull(sitemapFile);
  if (xmlContent === null) return false;

  const slugClean = slug.replace(/^blog-/, "");
  const canonicalUrl = "https://tourlytransfer.com/blog-" + slugClean;
  const today = phpDate("Y-m-d");

  let updated: string;
  if (xmlContent.includes(canonicalUrl)) {
    const pattern = new RegExp(`(<loc>${pregQuote(canonicalUrl)}<\\/loc>${WS}*<lastmod>)[^<]*(<\\/lastmod>)`, "i");
    updated = pregReplace(pattern, "${1}" + today + "$2", xmlContent);
  } else {
    const entry = "  <url>\n"
      + "    <loc>" + canonicalUrl + "</loc>\n"
      + "    <lastmod>" + today + "</lastmod>\n"
      + "    <changefreq>monthly</changefreq>\n"
      + "    <priority>0.7</priority>\n"
      + "  </url>\n";
    updated = xmlContent.split("</urlset>").join(entry + "</urlset>");
  }

  return writeFileSafe(sitemapFile, updated);
}

/**
 * Removes blog URL from sitemap.xml
 */
export function removeBlogFromSitemap(slug: string): boolean {
  const sitemapFile = sitePath("sitemap.xml");
  if (!isFile(sitemapFile)) return false;

  const xmlContent = readFileOrNull(sitemapFile);
  if (xmlContent === null) return false;

  const slugClean = slug.replace(/^blog-/, "");
  const canonicalUrl = "https://tourlytransfer.com/blog-" + slugClean;

  const pattern = new RegExp(`${WS}*<url>${WS}*<loc>${pregQuote(canonicalUrl)}<\\/loc>[\\s\\S]*?<\\/url>`, "i");
  const updated = pregReplace(pattern, "", xmlContent);

  return writeFileSafe(sitemapFile, updated);
}

/**
 * Rebuilds all cards in blog.html and ensures sitemap is fully synced
 */
export async function syncAllBlogsToHub(ctx: AdminContext): Promise<BlogHubSyncResult> {
  const hubFile = sitePath("blog.html");
  if (!isFile(hubFile)) {
    return { success: false, error: "blog.html not found." };
  }

  const allBlogs = await listAllBlogs(ctx); // Already sorted newest first
  const cards: string[] = [];
  for (const b of allBlogs) {
    cards.push(
      buildBlogCardHtml({
        slug: b.slug,
        title: b.title,
        desc: or(b.meta_desc, b.title),
        category: b.category,
        read_time: b.read_time,
        image: b.image,
        date: b.date,
      }),
    );
  }

  const cardsHtml = "\n" + cards.join("\n\n") + "\n    ";

  const hubContent = readFileOrNull(hubFile);
  if (hubContent === null) {
    return { success: false, error: "Cannot read blog.html" };
  }

  const pattern = new RegExp(`(<div${WS}+class=["']cards-grid["'][^>]*>)[\\s\\S]*?(<\\/div>${WS}*<\\/section>)`, "i");
  if (!pattern.test(hubContent)) {
    return { success: false, error: "Could not find cards-grid in blog.html" };
  }

  const updatedHub = hubContent.replace(pattern, (_match, open: string, close: string) => open + cardsHtml + close);

  // Make backup
  ensureBackupDir();
  copySilently(hubFile, path.join(ADMIN_BACKUP_DIR, "blog.html." + phpDate("Ymd-His") + ".full-sync.bak"));

  if (!writeFileSafe(hubFile, updatedHub)) {
    return { success: false, error: "Failed writing updated blog.html" };
  }

  // Also sync sitemap
  for (const b of allBlogs) {
    syncBlogToSitemap(b.slug);
  }

  return { success: true, count: allBlogs.length };
}
