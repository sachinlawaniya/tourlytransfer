/**
 * TourlyTransfer CMS Core Engine (admin/includes/cms_engine.php)
 * Safe offset text extraction, backup generation, and field parsing
 */
import fs from "node:fs";
import path from "node:path";
import { ADMIN_BACKUP_DIR, ensureDir, sitePath, siteRootHtmlFiles } from "./paths";
import { htmlEntityDecode, phpDate } from "./php";

export type CmsPage = { file: string; title: string; modified: number };
export type CmsField = { type: "text" | "attr"; offset: number; raw: string; tag: string };

export function cmsListPages(): CmsPage[] {
  const pages: CmsPage[] = [];
  for (const file of siteRootHtmlFiles()) {
    const name = path.basename(file);
    // Exclude blog articles here as they are managed in blogs.php
    if (/^blog-[a-z0-9-]+\.html$/.test(name)) continue;

    const html = fs.readFileSync(file, "utf8");
    const m = html.match(/<title>([\s\S]*?)<\/title>/);
    const title = m ? htmlEntityDecode(m[1].trim()) : name;
    pages.push({ file: name, title, modified: Math.floor(fs.statSync(file).mtimeMs / 1000) });
  }
  pages.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return pages;
}

export function cmsValidPage(name: string): boolean {
  return /^[a-z0-9._-]+\.html$/i.test(name) && fs.existsSync(sitePath(name)) && fs.statSync(sitePath(name)).isFile();
}

function cmsExcludedRanges(html: string): [number, number][] {
  const ranges: [number, number][] = [];
  for (const re of [/<script\b[\s\S]*?<\/script>/gi, /<style\b[\s\S]*?<\/style>/gi, /<!--[\s\S]*?-->/g]) {
    for (const hit of html.matchAll(re)) ranges.push([hit.index!, hit.index! + hit[0].length]);
  }
  return ranges;
}

function cmsInRanges(offset: number, ranges: [number, number][]): boolean {
  return ranges.some(([a, b]) => offset >= a && offset < b);
}

/** Looks back 400 bytes (as PHP's substr did) for the nearest opening tag. */
function cmsContextTag(bytes: Buffer, html: string, offset: number): string {
  const byteOffset = Buffer.byteLength(html.slice(0, offset), "utf8");
  const before = bytes.subarray(Math.max(0, byteOffset - 400), byteOffset).toString("latin1");
  const tags = [...before.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g)];
  return tags.length ? tags[tags.length - 1][1].toLowerCase() : "";
}

/** Offsets are string indexes into the same HTML the fields are written back to. */
export function cmsExtractFields(html: string): CmsField[] {
  const fields: CmsField[] = [];
  const excluded = cmsExcludedRanges(html);
  const bytes = Buffer.from(html, "utf8");

  for (const m of html.matchAll(/>([^<>]*\p{L}[^<>]*)</gu)) {
    const raw = m[1];
    const offset = m.index! + 1;
    if (cmsInRanges(offset, excluded)) continue;
    if (raw.trim() === "") continue;
    fields.push({ type: "text", offset, raw, tag: cmsContextTag(bytes, html, offset) });
  }

  for (const m of html.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]*)"/dg)) {
    const metaName = m[1];
    if (!["description", "og:title", "og:description"].includes(metaName)) continue;
    const raw = m[2];
    if (raw === "") continue;
    fields.push({ type: "attr", offset: m.indices![2]![0], raw, tag: `meta ${metaName}` });
  }

  fields.sort((a, b) => a.offset - b.offset);
  return fields;
}

export function cmsMakeBackup(page: string): void {
  try {
    ensureDir(ADMIN_BACKUP_DIR);
  } catch {
    return;
  }
  const source = sitePath(page);
  if (fs.existsSync(source)) {
    try {
      fs.copyFileSync(source, path.join(ADMIN_BACKUP_DIR, `${page}.${phpDate("Ymd_His")}.bak`));
    } catch {
      // @copy
    }
  }
}
