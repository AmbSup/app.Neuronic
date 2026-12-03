import nodemailer from "nodemailer";

// Generisches SMTP-Versand-Utility (Hostinger-Postfach). Getrennt von
// src/lib/notifications/twilio.ts, weil das SMS/WhatsApp ist -- hier geht's
// um klassischen E-Mail-Versand für interne Benachrichtigungen.

let cachedTransport: ReturnType<typeof nodemailer.createTransport> | null = null;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Fehlende Server-Konfiguration: ${name}`);
  return value;
}

function getTransport() {
  if (cachedTransport) return cachedTransport;
  cachedTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port: Number(process.env.SMTP_PORT) || 465,
    secure: true,
    auth: {
      user: required("SMTP_USER"),
      pass: required("SMTP_PASS"),
    },
  });
  return cachedTransport;
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const transport = getTransport();
  const from = process.env.SMTP_USER;
  await transport.sendMail({
    from: `Neuronic Automation <${from}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });
}
