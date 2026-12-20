import { runAdminScript } from "@/lib/admin/dispatch";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ script: string }> };

async function handle(request: Request, { params }: Params) {
  const { script } = await params;
  return runAdminScript(request, decodeURIComponent(script));
}

export { handle as GET, handle as POST, handle as HEAD };
