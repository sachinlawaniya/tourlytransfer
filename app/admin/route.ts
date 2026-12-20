import { runAdminScript } from "@/lib/admin/dispatch";

export const dynamic = "force-dynamic";

// "/admin/" is served by admin/index.php (DirectoryIndex).
async function handle(request: Request) {
  return runAdminScript(request, "index.php");
}

export { handle as GET, handle as POST, handle as HEAD };
