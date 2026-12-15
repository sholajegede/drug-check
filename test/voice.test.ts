import { describe, expect, it, vi } from 'vitest';
import { chunks, createVoice, inParallel, joinWithPauses, pcmToWav } from '@/lib/server/voice';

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

describe('inParallel', () => {
  it('keeps the order and never runs more than the limit at once', async () => {
    let running = 0;
    let most = 0;
    const out = await inParallel([30, 10, 20, 5, 15], async (ms) => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return ms * 2;
    }, 2);
    expect(out).toEqual([60, 20, 40, 10, 30]);
    expect(most).toBe(2);
  });
});

describe('pcm helpers', () => {
  it('puts a silence between pieces and a WAV header in front', () => {
    const joined = joinWithPauses([new Uint8Array([1, 2]), new Uint8Array([3, 4])], 10, 0.2);
    expect(Array.from(joined)).toEqual([1, 2, 0, 0, 0, 0, 3, 4]);
    const wav = pcmToWav(joined, 24_000);
    const view = new DataView(wav.buffer);
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe('RIFF');
    expect(view.getUint32(24, true)).toBe(24_000);
    expect(view.getUint32(40, true)).toBe(8);
    expect(Array.from(wav.slice(44))).toEqual(Array.from(joined));
  });
});

describe('speak', () => {
  it('voices long text in pieces side by side and returns one WAV', async () => {
    const bodies: string[] = [];
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://api.plotweaver.app/v1/speech/stream');
      const { text } = JSON.parse(String(init?.body)) as { text: string };
      bodies.push(text);
      return new Response(new Uint8Array([7, 7]), { headers: { 'content-type': 'application/octet-stream' } });
    });
    const sentence = 'This sentence is about sixty characters long for the test. ';
    const spoken = await createVoice('key', fetchFn as typeof fetch).speak(sentence.repeat(10).trim(), 'yo');
    expect(bodies.length).toBeGreaterThan(1);
    const wav = Buffer.from(spoken.audio, 'base64');
    expect(wav.subarray(0, 4).toString()).toBe('RIFF');
    expect(wav.readUInt32LE(24)).toBe(24_000);
  });
});
