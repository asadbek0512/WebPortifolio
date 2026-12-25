import nodemailer from 'nodemailer';
import { CONTACT_EMAIL } from '@/data/contact';
import type { ContactInput } from '@/lib/contactValidation';

const SMTP_HOST = 'smtp.gmail.com';
const SMTP_PORT = 465;
const FROM_DISPLAY_NAME = 'Khusanovdev Portfolio';
const SUBJECT_PREFIX = 'Portfolio: message from';

// Total worst case stays under ~9 s so the Vercel function does not time out.
const CONNECTION_TIMEOUT_MS = 3000;
const GREETING_TIMEOUT_MS = 2500;
const SOCKET_TIMEOUT_MS = 3000;

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;
const WHITESPACE = /\s+/g;
const UNKNOWN_ERROR_CODE = 'UNKNOWN';

export interface MailerCredentials {
  user: string;
  appPassword: string;
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

function singleLine(value: string): string {
  return value.replace(CONTROL_CHARS, ' ').replace(/ {2,}/g, ' ').trim();
}

function buildHtml({ name, email, message }: ContactInput): string {
  const label = 'margin:0 0 4px;font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;';
  const value = 'margin:0 0 16px;font-size:15px;color:#111827;';
  return (
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;">' +
    '<h2 style="margin:0 0 20px;font-size:18px;color:#111827;">New portfolio message</h2>' +
    `<p style="${label}">Name</p><p style="${value}">${escapeHtml(name)}</p>` +
    `<p style="${label}">Email</p><p style="${value}">${escapeHtml(email)}</p>` +
    `<p style="${label}">Message</p>` +
    `<p style="${value}white-space:pre-wrap;line-height:1.5;">${escapeHtml(message).replace(/\r?\n/g, '<br>')}</p>` +
    '</div>'
  );
}

function errorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error as { code: unknown };
    if (typeof code === 'string' && code.length > 0) return code;
  }
  return UNKNOWN_ERROR_CODE;
}

/**
 * Sends a contact message to the owner through Gmail SMTP. Returns true on success.
 * Never logs credentials, visitor data or raw errors (only a short error code).
 */
export async function sendContactMail(
  input: ContactInput,
  credentials: MailerCredentials,
): Promise<boolean> {
  const name = singleLine(input.name);
  const email = singleLine(input.email);
  const message = input.message.trim();
  const user = credentials.user.trim();

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: true,
    auth: { user, pass: credentials.appPassword.replace(WHITESPACE, '') },
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: GREETING_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
  });

  try {
    await transporter.sendMail({
      from: { name: FROM_DISPLAY_NAME, address: user },
      to: CONTACT_EMAIL,
      replyTo: { name, address: email },
      subject: `${SUBJECT_PREFIX} ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}\n`,
      html: buildHtml({ name, email, message }),
    });
    return true;
  } catch (error) {
    console.error(`[contact] mail delivery failed (${errorCode(error)})`);
    return false;
  } finally {
    transporter.close();
  }
}
