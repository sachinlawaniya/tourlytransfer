import { createContext, notFound, type AdminContext } from "./context";
import { closeAdminDb } from "./db";
import { ADMIN_SCRIPTS } from "./pages";

export type AdminHandler = (ctx: AdminContext) => Promise<Response>;

// What PHP sends alongside session_start() with the default "nocache" limiter.
const SESSION_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Expires: "Thu, 19 Nov 1981 08:52:00 GMT",
};

/** Runs admin/<script> for this request, the way Apache handed it to PHP. */
export async function runAdminScript(request: Request, script: string): Promise<Response> {
  const handler = Object.hasOwn(ADMIN_SCRIPTS, script) ? ADMIN_SCRIPTS[script] : undefined;
  if (!handler) return notFound();

  const ctx = await createContext(request, script);
  let response: Response;
  try {
    response = await handler(ctx);
  } finally {
    await closeAdminDb(ctx);
  }

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SESSION_HEADERS)) if (!headers.has(key)) headers.set(key, value);
  const cookie = ctx.session.commit(ctx.isHttps);
  if (cookie) headers.append("Set-Cookie", cookie);
  return new Response(request.method === "HEAD" ? null : response.body, { status: response.status, headers });
}
