import { describe, expect, it, vi } from 'vitest';
import { chunks, createVoice } from '@/lib/server/voice';

describe('chunks', () => {
  it('keeps whole sentences under the limit', () => {
    const text = 'One two. Three four five. Six.';
    expect(chunks(text, 18)).toEqual(['One two.', 'Three four five.', 'Six.']);
    expect(chunks(text, 100)).toEqual([text]);
  });

  it('splits a sentence that alone is too long', () => {
    expect(chunks('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('translate', () => {
  it('sends each chunk to Plotweaver and joins the result', async () => {
    const fetchFn = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const { text } = JSON.parse(String(init?.body)) as { text: string };
      return Response.json({ translated_text: `[${text}]` });
    });
    const voice = createVoice('key', fetchFn as typeof fetch);
    expect(await voice.translate('Hello. Bye.', 'en', 'yo')).toBe('[Hello. Bye.]');
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(String(url)).toBe('https://api.plotweaver.app/v1/translations');
    expect(JSON.parse(String(init?.body))).toMatchObject({ source_language: 'en', target_language: 'yo' });
    expect((init?.headers as Record<string, string>)['X-API-Key']).toBe('key');
  });

  it('skips the call when the languages are the same', async () => {
    const fetchFn = vi.fn();
    expect(await createVoice('key', fetchFn).translate('Hi', 'en', 'en')).toBe('Hi');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('waits once on 429 then succeeds', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const fetchFn = vi.fn(async () =>
      ++calls === 1
        ? new Response('', { status: 429, headers: { 'retry-after': '1' } })
        : Response.json({ translated_text: 'ok' }),
    );
    const pending = createVoice('key', fetchFn as typeof fetch).translate('Hi.', 'en', 'ha');
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toBe('ok');
    vi.useRealTimers();
  });
});
