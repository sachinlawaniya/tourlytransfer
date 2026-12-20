import type { Viewport } from "next";
import type { HeadNode, SitePage } from "@/lib/site";

const REACT_PROP: Record<string, string> = {
  class: "className",
  charset: "charSet",
  "http-equiv": "httpEquiv",
  crossorigin: "crossOrigin",
  fetchpriority: "fetchPriority",
  hreflang: "hrefLang",
  referrerpolicy: "referrerPolicy",
  imagesrcset: "imageSrcSet",
  imagesizes: "imageSizes",
  itemprop: "itemProp",
  nomodule: "noModule",
  tabindex: "tabIndex",
};
const BOOLEAN_PROPS = new Set(["async", "defer", "nomodule", "disabled"]);

/** The original `<link rel="preload" onload="this.onload=null;this.rel='stylesheet'">` idiom. */
const ASYNC_STYLESHEET_ATTR = "data-async-stylesheet";
const ASYNC_STYLESHEET_SCRIPT = `(function(){var a="${ASYNC_STYLESHEET_ATTR}";function s(l){if(l.hasAttribute(a)){l.removeAttribute(a);l.rel="stylesheet";}}document.addEventListener("load",function(e){var t=e.target;if(t&&t.tagName==="LINK")s(t);},true);var l=document.querySelectorAll("link["+a+"]");for(var i=0;i<l.length;i++){if(performance.getEntriesByName(l[i].href).length)s(l[i]);}})();`;

function toProps(attrs: Record<string, string>): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(attrs)) {
    const lower = name.toLowerCase();
    if (lower.startsWith("on")) continue;
    if (lower === "style") {
      props.style = Object.fromEntries(
        value
          .split(";")
          .map((rule) => rule.split(/:(.*)/s).map((p) => p.trim()))
          .filter(([k, v]) => k && v)
          .map(([k, v]) => [k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), v]),
      );
      continue;
    }
    const prop = REACT_PROP[lower] ?? (lower.startsWith("data-") || lower.startsWith("aria-") ? lower : name);
    props[prop] = BOOLEAN_PROPS.has(lower) ? true : value;
  }
  return props;
}

function isAsyncStylesheet(node: HeadNode) {
  return node.tag === "link" && /this\.rel\s*=\s*'stylesheet'/.test(node.attrs.onload ?? "");
}

function renderHeadNode(node: HeadNode, key: number) {
  const props = { ...toProps(node.attrs), key };
  switch (node.tag) {
    case "title":
      return <title key={key}>{node.inner ?? ""}</title>;
    case "script":
      return <script {...props} dangerouslySetInnerHTML={node.inner ? { __html: node.inner } : undefined} />;
    case "style":
      return <style {...props} dangerouslySetInnerHTML={{ __html: node.inner ?? "" }} />;
    case "noscript":
      return <noscript {...props} dangerouslySetInnerHTML={{ __html: node.inner ?? "" }} />;
    case "link":
      return <link {...props} {...(isAsyncStylesheet(node) ? { [ASYNC_STYLESHEET_ATTR]: "" } : {})} />;
    case "meta":
      return <meta {...props} />;
    case "base":
      return <base {...props} />;
    default:
      return null;
  }
}

export function pageViewport(page: SitePage): Viewport {
  const viewport: Record<string, string | number | boolean> = {};
  for (const part of (page.viewport ?? "").split(",")) {
    const [rawKey, rawValue] = part.split("=").map((p) => p.trim());
    if (!rawKey || rawValue === undefined) continue;
    const key = rawKey.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const numeric = Number(rawValue);
    viewport[key] = key === "userScalable" ? rawValue === "yes" || rawValue === "1" : Number.isNaN(numeric) ? rawValue : numeric;
  }
  return viewport as Viewport;
}

export default function HtmlDocument({ page }: { page: SitePage }) {
  const hasAsyncStylesheets = page.head.some(isAsyncStylesheet);
  return (
    <html {...toProps(page.htmlAttrs)} suppressHydrationWarning>
      <head>
        {page.head.map(renderHeadNode)}
        {hasAsyncStylesheets && <script dangerouslySetInnerHTML={{ __html: ASYNC_STYLESHEET_SCRIPT }} />}
      </head>
      <body {...toProps(page.bodyAttrs)} suppressHydrationWarning>
        {/* React re-applies innerHTML set directly on <body> when hydrating, which would wipe what the
            page scripts already did; a box-less wrapper keeps the markup out of React's hands. */}
        <tourly-page style={{ display: "contents" }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
      </body>
    </html>
  );
}
