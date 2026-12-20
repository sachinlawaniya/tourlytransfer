import { postOnly } from "@/lib/payment/php";

export { POST } from "@/lib/payment/endpoints/quote";
export const GET = postOnly;
export const PUT = postOnly;
export const DELETE = postOnly;
export const PATCH = postOnly;
