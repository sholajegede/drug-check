import { generateSpeech, transcribe } from 'ai';
import { createPlotweaver, type PlotweaverProvider } from 'plotweaver-ai-provider';
import type { Language } from '@/lib/languages';
import { isLanguage } from '@/lib/languages';
import type { SpokenText } from '@/lib/types';

const BASE_URL = 'https://api.plotweaver.app/v1';
const MAX_TRANSLATION_CHARS = 1800;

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
      const parts: string[] = [];
      for (const chunk of chunks(text, MAX_TRANSLATION_CHARS)) {
        parts.push(await translateChunk(chunk, source, target));
      }
      return parts.join(' ');
    },

    async speak(text, language) {
      const { audio } = await generateSpeech({
        model: plotweaver.speech(),
        text,
        language,
        maxRetries: 1,
      });
      return { language, text, audio: audio.base64 };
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
