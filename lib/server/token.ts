import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * The scan result travels with the browser instead of living in a database. It is signed, so
 * the speak and ask routes only voice text this server wrote.
 */
export function sign<T>(payload: T, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ at: now, payload })).toString('base64url');
  return `${body}.${mac(body, secret)}`;
}

export function verify<T>(token: unknown, secret: string, now = Date.now()): T | null {
  if (typeof token !== 'string') return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;

  const expected = Buffer.from(mac(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const { at, payload } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      at: number;
      payload: T;
    };
    return now - at <= MAX_AGE_MS ? payload : null;
  } catch {
    return null;
  }
}

function mac(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}
