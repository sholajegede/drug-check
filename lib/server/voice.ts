import { generateSpeech, transcribe } from 'ai';
import { createPlotweaver, type PlotweaverProvider } from 'plotweaver-ai-provider';
import type { Language } from '@/lib/languages';
import { isLanguage } from '@/lib/languages';
import type { SpokenText } from '@/lib/types';

const BASE_URL = 'https://api.plotweaver.app/v1';
const TRANSLATION_CHUNK = 500;
const SPEECH_CHUNK = 260;
const PARALLEL = 4;
const PCM_RATE = 24_000;
const PAUSE_SECONDS = 0.15;

export class VoiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'VoiceError';
  }
}

export interface Voice {
  translate(text: string, source: Language, target: Language): Promise<string>;
  speak(text: string, language: Language): Promise<SpokenText>;
  listen(
    audio: Uint8Array,
    keyterms: string[],
  ): Promise<{ text: string; language: Language | null }>;
}

export function createVoice(apiKey: string, fetchFn: typeof fetch = fetch): Voice {
  const plotweaver: PlotweaverProvider = createPlotweaver({ apiKey, fetch: fetchFn });

  async function translateChunk(
    text: string,
    source: Language,
    target: Language,
    attempt = 0,
  ): Promise<string> {
    const response = await fetchFn(`${BASE_URL}/translations`, {
      method: 'POST',
      headers: { 'X-API-Key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, source_language: source, target_language: target }),
    });
    if (response.status === 429 && attempt === 0) {
      const wait = Math.min(Number(response.headers.get('retry-after')) || 2, 5);
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      return translateChunk(text, source, target, 1);
    }
    if (!response.ok) {
      throw new VoiceError(`Plotweaver translation failed (${response.status})`, response.status);
    }
    const body = (await response.json()) as { translated_text?: string };
    if (!body.translated_text) throw new VoiceError('Plotweaver returned no translation', 502);
    return body.translated_text;
  }

  return {
    async translate(text, source, target) {
      if (source === target) return text;
      const parts = await inParallel(chunks(text, TRANSLATION_CHUNK), (chunk) =>
        translateChunk(chunk, source, target),
      );
      return parts.join(' ');
    },

    async speak(text, language) {
      const pieces = await inParallel(chunks(text, SPEECH_CHUNK), async (piece) => {
        const { audio } = await generateSpeech({
          model: plotweaver.speech(),
          text: piece,
          language,
          outputFormat: 'pcm',
          maxRetries: 1,
        });
        return audio.uint8Array;
      });
      const wav = pcmToWav(joinWithPauses(pieces, PCM_RATE, PAUSE_SECONDS), PCM_RATE);
      return { language, text, audio: Buffer.from(wav).toString('base64') };
    },

    async listen(audio, keyterms) {
      const result = await transcribe({
        model: plotweaver.transcription(),
        audio,
        providerOptions: {
          plotweaver: { domain: 'medical', keyterms: keyterms.slice(0, 20) },
        },
        maxRetries: 1,
      });
      return {
        text: result.text.trim(),
        language: isLanguage(result.language) ? result.language : null,
      };
    },
  };
}

/**
 * Long text is slow to voice or translate in one request, so it is cut at sentence ends and the
 * pieces run side by side, a few at a time to stay inside Plotweaver's limits, in order.
 */
export async function inParallel<T, R>(items: T[], work: (item: T) => Promise<R>, limit = PARALLEL): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Joins 16-bit PCM pieces with a short silence between sentences. */
export function joinWithPauses(pieces: Uint8Array[], rate: number, seconds: number): Uint8Array {
  const gap = Math.round(rate * seconds) * 2;
  const total = pieces.reduce((sum, p) => sum + p.length, 0) + gap * Math.max(0, pieces.length - 1);
  const out = new Uint8Array(total);
  let offset = 0;
  pieces.forEach((piece, i) => {
    out.set(piece, offset);
    offset += piece.length + (i < pieces.length - 1 ? gap : 0);
  });
  return out;
}

/** Wraps raw 16-bit mono PCM in a WAV header so any browser can play it. */
export function pcmToWav(pcm: Uint8Array, rate: number): Uint8Array {
  const length = pcm.length - (pcm.length % 2);
  const out = new Uint8Array(44 + length);
  const view = new DataView(out.buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) out[offset + i] = value.charCodeAt(i);
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length, true);
  out.set(pcm.subarray(0, length), 44);
  return out;
}

/** Splits at sentence ends so each translation request gets whole sentences. */
export function chunks(text: string, max: number): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > max) {
      out.push(current.trim());
      current = '';
    }
    if (sentence.length > max) {
      for (let i = 0; i < sentence.length; i += max) out.push(sentence.slice(i, i + max).trim());
      continue;
    }
    current += sentence;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
