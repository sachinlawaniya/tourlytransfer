import { postOnly } from "@/lib/payment/php";

export { POST } from "@/lib/payment/endpoints/create-booking-request";
export const GET = postOnly;
export const PUT = postOnly;
export const DELETE = postOnly;
export const PATCH = postOnly;
