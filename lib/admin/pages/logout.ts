// admin/logout.php
import { redirect, type AdminContext } from "../context";
import { adminLogout } from "../auth";

export default async function logout(ctx: AdminContext): Promise<Response> {
  adminLogout(ctx);
  return redirect("login.php?logged_out=1");
}
