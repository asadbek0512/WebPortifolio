export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 80,
  emailMax: 254,
  messageMin: 10,
  messageMax: 2000,
} as const;

export const CONTACT_FIELDS = ['name', 'email', 'message'] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactErrorCode = 'required' | 'too_short' | 'too_long' | 'invalid_email' | 'invalid';
export type ContactErrors = Partial<Record<ContactField, ContactErrorCode>>;

export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// control characters except tab / newline (allowed in the message only)
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const LINE_BREAKS = /[\r\n]/;

function checkText(
  value: string,
  min: number,
  max: number,
  singleLine: boolean,
): ContactErrorCode | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return 'required';
  if (trimmed.length < min) return 'too_short';
  if (trimmed.length > max) return 'too_long';
  if (CONTROL_CHARS.test(trimmed)) return 'invalid';
  if (singleLine && LINE_BREAKS.test(trimmed)) return 'invalid';
  return null;
}

/** Shared by the form (client) and the API route (server). */
export function validateContact(input: ContactInput): ContactErrors {
  const errors: ContactErrors = {};

  const nameError = checkText(input.name, CONTACT_LIMITS.nameMin, CONTACT_LIMITS.nameMax, true);
  if (nameError) errors.name = nameError;

  const email = input.email.trim();
  if (email.length === 0) errors.email = 'required';
  else if (email.length > CONTACT_LIMITS.emailMax) errors.email = 'too_long';
  else if (!EMAIL_PATTERN.test(email) || CONTROL_CHARS.test(email)) errors.email = 'invalid_email';

  const messageError = checkText(
    input.message,
    CONTACT_LIMITS.messageMin,
    CONTACT_LIMITS.messageMax,
    false,
  );
  if (messageError) errors.message = messageError;

  return errors;
}

export function hasErrors(errors: ContactErrors): boolean {
  return Object.keys(errors).length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ParsedContactBody {
  input: ContactInput;
  honeypot: string;
}

/** Narrow an untrusted JSON value into a typed payload; null when the shape is wrong. */
export function parseContactBody(raw: unknown): ParsedContactBody | null {
  if (!isRecord(raw)) return null;
  const { name, email, message, website } = raw;
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') {
    return null;
  }
  return {
    input: { name, email, message },
    honeypot: typeof website === 'string' ? website : '',
  };
}
