import { LEGACY_POST } from "@/lib/payment/endpoints/create-booking-request";
import { postOnly } from "@/lib/payment/php";

export const POST = LEGACY_POST;
export const GET = postOnly;
export const PUT = postOnly;
export const DELETE = postOnly;
export const PATCH = postOnly;
