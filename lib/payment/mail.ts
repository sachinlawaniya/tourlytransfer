import nodemailer from "nodemailer";

// Replaces PHP's @mail(): failures are logged and never block the booking response.

const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true" || process.env.SMTP_PORT === "465",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
    })
  : null;

const DEFAULT_FROM = process.env.MAIL_FROM || "TourlyTransfer <booking@tourlytransfer.com>";

export async function sendMail(options: { to: string; subject: string; text: string; from?: string; replyTo?: string }) {
  if (!transport) {
    console.warn(`[Mail] SMTP not configured; skipped "${options.subject}" to ${options.to}`);
    return;
  }
  try {
    await transport.sendMail({
      from: options.from ?? DEFAULT_FROM,
      to: options.to,
      subject: options.subject,
      text: options.text,
      replyTo: options.replyTo || undefined,
    });
  } catch (error) {
    console.error(`[Mail] Failed to send "${options.subject}": ${(error as Error).message}`);
  }
}
