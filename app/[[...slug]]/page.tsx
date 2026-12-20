import { notFound } from "next/navigation";
import { fileForSlug } from "@/lib/site";

// Pages are read per request because the admin CMS edits and creates them at runtime.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug?: string[] }> };

// The whole document, including <body>, is rendered by the layout from the original HTML file.
export default async function SitePage({ params }: Props) {
  const { slug } = await params;
  if (!fileForSlug(slug)) notFound();
  return null;
}
