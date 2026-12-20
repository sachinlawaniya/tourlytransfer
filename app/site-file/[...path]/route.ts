import fs from "node:fs";
import { cacheControlFor, mimeFor, publicFileFor } from "@/lib/runtime-public";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ path: string[] }> };

async function serve(request: Request, { params }: Params) {
  const { path } = await params;
  const file = publicFileFor(`/${path.join("/")}`);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response("Not Found", { status: 404 });
  const headers: Record<string, string> = { "Content-Type": mimeFor(file) };
  const cache = cacheControlFor(file);
  if (cache) headers["Cache-Control"] = cache;
  const body = request.method === "HEAD" ? null : fs.readFileSync(file);
  return new Response(body, { headers });
}

export { serve as GET, serve as HEAD };
