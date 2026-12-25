import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { hasErrors, parseContactBody, validateContact } from '@/lib/contactValidation';
import { sendContactMail } from '@/lib/contactMailer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MS_PER_HOUR = 60 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_MS = MS_PER_HOUR;
const MAX_TRACKED_CLIENTS = 5000;
const MAX_BODY_CHARS = 10_000;
const UNKNOWN_CLIENT = 'unknown';

const STATUS_OK = 200;
const STATUS_BAD_REQUEST = 400;
const STATUS_PAYLOAD_TOO_LARGE = 413;
const STATUS_RATE_LIMITED = 429;
const STATUS_BAD_GATEWAY = 502;
const STATUS_UNAVAILABLE = 503;

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

// In-memory limiter: resets on restart and is per server instance (fine for a single VPS).
const requestLog = new Map<string, number[]>();

function reply(body: Record<string, unknown>, status: number, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first || request.headers.get('x-real-ip') || UNKNOWN_CLIENT;
}

/** Records the attempt; returns seconds to wait when the client is over the limit, else 0. */
function consumeRateLimit(key: string, now: number): number {
  const recent = (requestLog.get(key) ?? []).filter((at) => now - at < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestLog.set(key, recent);
    return Math.ceil((recent[0] + RATE_LIMIT_WINDOW_MS - now) / 1000);
  }
  recent.push(now);
  requestLog.set(key, recent);

  if (requestLog.size > MAX_TRACKED_CLIENTS) {
    requestLog.forEach((stamps, client) => {
      if (stamps.every((at) => now - at >= RATE_LIMIT_WINDOW_MS)) requestLog.delete(client);
    });
  }
  return 0;
}

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) {
      return reply({ ok: false, error: 'payload_too_large' }, STATUS_PAYLOAD_TOO_LARGE);
    }
    raw = JSON.parse(text);
  } catch {
    return reply({ ok: false, error: 'invalid_body' }, STATUS_BAD_REQUEST);
  }

  const body = parseContactBody(raw);
  if (!body) return reply({ ok: false, error: 'invalid_body' }, STATUS_BAD_REQUEST);

  // honeypot: bots fill the hidden field. Pretend success, deliver nothing.
  if (body.honeypot.trim().length > 0) return reply({ ok: true }, STATUS_OK);

  const retryAfter = consumeRateLimit(getClientKey(request), Date.now());
  if (retryAfter > 0) {
    return reply({ ok: false, error: 'rate_limited' }, STATUS_RATE_LIMITED, {
      'Retry-After': String(retryAfter),
    });
  }

  const errors = validateContact(body.input);
  if (hasErrors(errors)) return reply({ ok: false, error: 'validation', errors }, STATUS_BAD_REQUEST);

  const user = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD;
  if (!user || !appPassword) {
    return reply({ ok: false, error: 'not_configured' }, STATUS_UNAVAILABLE);
  }

  const delivered = await sendContactMail(body.input, { user, appPassword });
  if (!delivered) return reply({ ok: false, error: 'delivery_failed' }, STATUS_BAD_GATEWAY);

  return reply({ ok: true }, STATUS_OK);
}
