/**
 * TourlyTransfer Admin Portal Entry Router (admin/index.php)
 */
import { redirect, type AdminContext } from "../context";
import { adminIsAuthenticated } from "../auth";

export default async function indexPhp(ctx: AdminContext): Promise<Response> {
  return adminIsAuthenticated(ctx) ? redirect("dashboard.php") : redirect("login.php");
}
