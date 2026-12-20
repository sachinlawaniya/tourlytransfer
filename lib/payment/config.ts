import path from "node:path";

// While empty, the booking flow falls back to the no-payment path and no Stripe call runs.
export const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? "";
export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";
export const BOOKING_NOTIFY_EMAIL = process.env.BOOKING_NOTIFY_EMAIL || "booking@tourlytransfer.com";

/** Writable directory that replaces the PHP site's payment/logs and admin/data folders. */
export const STORAGE_DIR = process.env.STORAGE_DIR || path.join(process.cwd(), "storage");
export const PAYMENT_LOG_DIR = path.join(STORAGE_DIR, "payment", "logs");
export const ADMIN_DATA_DIR = path.join(STORAGE_DIR, "admin", "data");
