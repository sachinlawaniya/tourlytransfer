import HtmlDocument, { pageViewport } from "@/components/HtmlDocument";
import { fileForSlug, loadPage } from "@/lib/site";

type Props = { params: Promise<{ slug?: string[] }> };

async function pageFor(params: Props["params"]) {
  const { slug } = await params;
  return loadPage(fileForSlug(slug) ?? "404.html");
}

export async function generateViewport({ params }: Props) {
  return pageViewport(await pageFor(params));
}

export default async function SiteLayout({ params }: Props & { children: React.ReactNode }) {
  return <HtmlDocument page={await pageFor(params)} />;
}
