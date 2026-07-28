import nodemailer from "nodemailer";
import { fullProductName } from "@/lib/config";

// Real SMTP delivery for the signup verification code -- reads your own
// mail provider's settings from .env (see SMTP_* in .env.example). Works
// with Gmail (an "app password", not your normal password), Microsoft
// 365, or any SMTP relay your IT team gives you. Nothing here is
// KenGen-specific; swapping providers is just changing the env vars.
let cachedTransporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      "Email isn't configured yet -- set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in .env (see .env.example for the format your provider needs)."
    );
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 = implicit TLS; 587/25 use STARTTLS instead
    auth: { user, pass },
  });
  return cachedTransporter;
}

// Generic send -- sendVerificationEmail below is one caller; meeting
// invite emails (lib/meetingHelpers.ts) are another. Keeping one shared
// function means both go through the same transporter/from-address setup
// instead of duplicating it.
export async function sendMail({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transporter.sendMail({ from: `"${fullProductName}" <${from}>`, to, subject, text, html });
}

export async function sendVerificationEmail(to: string, code: string) {
  await sendMail({
    to,
    subject: `Your verification code: ${code}`,
    text: `Your ${fullProductName} verification code is ${code}. It expires in 10 minutes. If you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 420px; margin: 0 auto;">
        <p style="font-size: 14px; color: #444;">Your ${fullProductName} verification code is:</p>
        <p style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #3B2E8C; margin: 16px 0;">${code}</p>
        <p style="font-size: 12px; color: #888;">This code expires in 10 minutes. If you didn't request this, you can ignore this email.</p>
      </div>
    `,
  });
}

export async function sendMeetingInviteEmail(
  to: string,
  opts: { title: string; hostName: string; url: string; scheduledAt: Date | null }
) {
  const when = opts.scheduledAt
    ? opts.scheduledAt.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
    : "now";
  await sendMail({
    to,
    subject: `Meeting invite: ${opts.title}`,
    text: `${opts.hostName} invited you to "${opts.title}" (${when}). Join here: ${opts.url}`,
    html: `
      <div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 420px; margin: 0 auto;">
        <p style="font-size: 14px; color: #444;">${opts.hostName} invited you to a ${fullProductName} meeting:</p>
        <p style="font-size: 18px; font-weight: 700; color: #3B2E8C; margin: 12px 0 4px;">${opts.title}</p>
        <p style="font-size: 13px; color: #666; margin: 0 0 16px;">${when}</p>
        <a href="${opts.url}" style="display:inline-block; background:#3B2E8C; color:#fff; text-decoration:none; padding:10px 18px; border-radius:999px; font-size:14px;">Join meeting</a>
      </div>
    `,
  });
}
