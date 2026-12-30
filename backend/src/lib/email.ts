import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";

/**
 * Transactional email service (Section 2.1 — staff mail only in v1).
 * Never sends emails to client's contacts in version 1.
 *
 * Transport:
 *  - Google Gmail SMTP (with App Password) when SMTP_USER & SMTP_PASS are set
 *  - Dry-run console log when SMTP credentials are not configured
 */
let smtpTransporter: Transporter | null = null;

function getSmtpTransporter(): Transporter {
  if (!smtpTransporter) {
    const secure = env.SMTP_SECURE ?? env.SMTP_PORT === 465;
    smtpTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return smtpTransporter;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  if (env.SMTP_USER && env.SMTP_PASS) {
    const from = env.MAIL_FROM || env.EMAIL_FROM || env.SMTP_USER;
    await getSmtpTransporter().sendMail({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    return;
  }

  console.log(
    `[email:dry-run] to=${params.to} from=${env.EMAIL_FROM} subject="${params.subject}"`
  );
}
