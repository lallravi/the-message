import { Resend } from "resend";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { formatLocation, parseDeviceLabel } from "@/lib/request-context";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

function getFromAddress() {
  return process.env.EMAIL_FROM ?? "Themessage.app <onboarding@resend.dev>";
}

function getSmtpTransport() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_PORT === "465",
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  });
}

async function sendEmail(to: string, subject: string, html: string, text: string) {
  if (resend) {
    await resend.emails.send({
      from: getFromAddress(),
      to,
      subject,
      html,
    });
    return;
  }

  const smtp = getSmtpTransport();
  if (smtp) {
    await smtp.sendMail({
      from: getFromAddress(),
      to,
      subject,
      html,
      text,
    });
    return;
  }

  console.log(`\n[dev email] ${subject} -> ${to}\n${text}\n`);
}

export async function getAdminAlertEmail() {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (configured) return configured;

  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { email: true },
  });
  return admin?.email ?? null;
}

export async function sendAdminAccessAlert(details: {
  outcome: string;
  name?: string | null;
  email?: string | null;
  ipAddress?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  userAgent?: string | null;
  reason?: string | null;
  timestamp?: Date;
}) {
  const to = await getAdminAlertEmail();
  if (!to) {
    console.log("[dev email] No admin email configured for access alert.");
    return;
  }

  const when = (details.timestamp ?? new Date()).toISOString();
  const location = formatLocation(details);
  const device = parseDeviceLabel(details.userAgent);
  const adminUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/admin/users`;
  const subject = `Themessage.app access alert: ${details.outcome}`;
  const text = [
    `Outcome: ${details.outcome}`,
    `Member: ${details.name ?? "Unknown"} <${details.email ?? "unknown"}>` ,
    `IP: ${details.ipAddress ?? "unknown"}`,
    `Location: ${location}`,
    `Device: ${device}`,
    `User agent: ${details.userAgent ?? "unknown"}`,
    `Time: ${when}`,
    details.reason ? `Reason: ${details.reason}` : null,
    `Review: ${adminUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `
    <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto;">
      <h2 style="color:#4b3b2a;">Access alert: ${details.outcome}</h2>
      <p><strong>Member:</strong> ${details.name ?? "Unknown"} (${details.email ?? "unknown"})</p>
      <p><strong>IP:</strong> ${details.ipAddress ?? "unknown"}</p>
      <p><strong>Location:</strong> ${location}</p>
      <p><strong>Device:</strong> ${device}</p>
      <p><strong>Time:</strong> ${when}</p>
      ${details.reason ? `<p><strong>Reason:</strong> ${details.reason}</p>` : ""}
      <p><a href="${adminUrl}">Open /admin/users</a> to review this activity.</p>
    </div>
  `;

  try {
    await sendEmail(to, subject, html, text);
  } catch (error) {
    console.error("Failed to send admin access alert", error);
  }
}

export async function sendVerificationEmail(to: string, verifyUrl: string) {
  if (!resend) {
    // No email provider configured — print the link so local dev can still
    // complete the verification flow without a real inbox.
    console.log(
      `\n[dev email] Verification link for ${to}:\n${verifyUrl}\n`
    );
    return;
  }

  await resend.emails.send({
    from: getFromAddress(),
    to,
    subject: "Verify your email — Themessage.app",
    html: `
      <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color:#4b3b2a;">The Message of the Hour</h2>
        <p>Thank you for signing up. Please confirm your email address to activate your account.</p>
        <p>
          <a href="${verifyUrl}" style="display:inline-block;background:#8a5a2c;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
            Verify my email
          </a>
        </p>
        <p style="color:#666;font-size:13px;">If the button doesn't work, copy and paste this link into your browser:<br/>${verifyUrl}</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  if (!resend) {
    console.log(`\n[dev email] Password reset link for ${to}:\n${resetUrl}\n`);
    return;
  }

  await resend.emails.send({
    from: getFromAddress(),
    to,
    subject: "Reset your password — Themessage.app",
    html: `
      <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color:#4b3b2a;">The Message of the Hour</h2>
        <p>We received a request to reset your password. If you didn't make this request, you can safely ignore this email.</p>
        <p>
          <a href="${resetUrl}" style="display:inline-block;background:#8a5a2c;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">
            Reset my password
          </a>
        </p>
        <p style="color:#666;font-size:13px;">This link expires in 1 hour. If the button doesn't work, copy and paste this link into your browser:<br/>${resetUrl}</p>
      </div>
    `,
  });
}
