import { describe, expect, it } from 'vitest';
import { sign, verify } from '@/lib/server/token';

describe('scan tokens', () => {
  const secret = 'test-secret';

  it('round-trips a payload', () => {
    expect(verify(sign({ script: 'hi' }, secret), secret)).toEqual({ script: 'hi' });
  });

  it('rejects a changed payload, a wrong secret and junk', () => {
    const token = sign({ script: 'hi' }, secret);
    const [, mac] = token.split('.');
    const forged = `${Buffer.from(JSON.stringify({ at: Date.now(), payload: { script: 'other' } })).toString('base64url')}.${mac}`;
    expect(verify(forged, secret)).toBeNull();
    expect(verify(token, 'other-secret')).toBeNull();
    expect(verify('nope', secret)).toBeNull();
    expect(verify(42, secret)).toBeNull();
  });

  it('expires after six hours', () => {
    const token = sign({ script: 'hi' }, secret, 0);
    expect(verify(token, secret, 6 * 60 * 60 * 1000)).toEqual({ script: 'hi' });
    expect(verify(token, secret, 6 * 60 * 60 * 1000 + 1)).toBeNull();
  });
});
