import HtmlDocument, { pageViewport } from "@/components/HtmlDocument";
import { loadPage } from "@/lib/site";

export function generateViewport() {
  return pageViewport(loadPage("404.html"));
}

export default function GlobalNotFound() {
  return <HtmlDocument page={loadPage("404.html")} />;
}
