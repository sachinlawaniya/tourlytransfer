import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse, type HTMLElement } from "node-html-parser";

export const SITE_DIR = path.join(process.cwd(), "content", "site");

export type HeadNode = {
  tag: string;
  attrs: Record<string, string>;
  /** Raw inner HTML for script/style/noscript, decoded text for title. */
  inner?: string;
};

export type SitePage = {
  file: string;
  htmlAttrs: Record<string, string>;
  head: HeadNode[];
  viewport: string | null;
  bodyAttrs: Record<string, string>;
  bodyHtml: string;
};

function walk(dir: string, base = ""): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel));
    else if (entry.name.toLowerCase().endsWith(".html")) out.push(rel);
  }
  return out;
}

/** Every HTML file in content/site, relative with forward slashes (e.g. "de/index.html"). */
export const listHtmlFiles = cache(() => walk(SITE_DIR).sort());

/**
 * Clean-URL slugs served with a 200, mirroring the Apache rewrite "$path -> $path.html".
 * "index.html" is also reachable at "/" and "de/index.html" at "/de/".
 */
export function listSlugs(): string[][] {
  const slugs: string[][] = [[]];
  for (const file of listHtmlFiles()) {
    const clean = file.replace(/\.html$/i, "");
    slugs.push(clean.split("/"));
    if (clean.endsWith("/index")) slugs.push(clean.slice(0, -"/index".length).split("/"));
  }
  return slugs;
}

export function fileForSlug(slug: string[] | undefined): string | null {
  const files = new Set(listHtmlFiles());
  if (!slug || slug.length === 0) return "index.html";
  const joined = slug.map((s) => decodeURIComponent(s)).join("/");
  if (files.has(`${joined}.html`)) return `${joined}.html`;
  if (files.has(`${joined}/index.html`)) return `${joined}/index.html`;
  return null;
}

function parseAttrs(source: string): Record<string, string> {
  const el = parse(`<x ${source}></x>`).firstChild as HTMLElement | null;
  return el ? { ...el.attributes } : {};
}

const parsedPages = new Map<string, { mtimeMs: number; size: number; page: SitePage }>();

/** Parsed page, re-read whenever the admin panel rewrites the file. */
export const loadPage = cache((file: string): SitePage => {
  const stat = fs.statSync(path.join(SITE_DIR, file));
  const hit = parsedPages.get(file);
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.page;
  const page = parsePage(file);
  parsedPages.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, page });
  return page;
});

function parsePage(file: string): SitePage {
  const raw = fs.readFileSync(path.join(SITE_DIR, file), "utf8");

  const htmlMatch = raw.match(/<html\b([^>]*)>/i);
  const headOpen = raw.match(/<head\b[^>]*>/i);
  const headStart = headOpen ? headOpen.index! + headOpen[0].length : 0;
  const headEnd = raw.search(/<\/head\s*>/i);
  const afterHead = headEnd >= 0 ? raw.indexOf(">", headEnd) + 1 : headStart;

  const bodyOpen = /<body\b([^>]*)>/i.exec(raw.slice(afterHead));
  const bodyStart = bodyOpen ? afterHead + bodyOpen.index + bodyOpen[0].length : afterHead;
  let bodyEnd = raw.toLowerCase().lastIndexOf("</body>");
  if (bodyEnd < bodyStart) bodyEnd = raw.toLowerCase().lastIndexOf("</html>");
  if (bodyEnd < bodyStart) bodyEnd = raw.length;

  const headRoot = parse(raw.slice(headStart, headEnd >= 0 ? headEnd : headStart), {
    comment: false,
    blockTextElements: { script: true, style: true, noscript: true },
  });

  let viewport: string | null = null;
  const head: HeadNode[] = [];
  for (const node of headRoot.childNodes) {
    if (node.nodeType !== 1) continue;
    const el = node as HTMLElement;
    const tag = el.rawTagName.toLowerCase();
    const attrs = { ...el.attributes };
    if (tag === "meta" && "charset" in attrs) continue;
    if (tag === "meta" && attrs.name?.toLowerCase() === "viewport") {
      viewport = attrs.content ?? null;
      continue;
    }
    if (tag === "title") head.push({ tag, attrs, inner: el.text });
    else if (tag === "script" || tag === "style" || tag === "noscript") head.push({ tag, attrs, inner: el.innerHTML });
    else head.push({ tag, attrs });
  }

  return {
    file,
    htmlAttrs: htmlMatch ? parseAttrs(htmlMatch[1]) : {},
    head,
    viewport,
    bodyAttrs: bodyOpen ? parseAttrs(bodyOpen[1]) : {},
    bodyHtml: raw.slice(bodyStart, bodyEnd),
  };
}
