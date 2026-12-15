import type { Language } from '@/lib/languages';
import type { AskResult, ScanResult, SpokenText } from '@/lib/types';

async function read<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? 'Something went wrong. Try again.');
  return body;
}

export async function scan(photo: Blob): Promise<ScanResult> {
  const form = new FormData();
  form.append('image', photo, 'pack.jpg');
  return read(await fetch('/api/scan', { method: 'POST', body: form }));
}

export async function speak(token: string, language: Language): Promise<SpokenText> {
  return read(
    await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, language }),
    }),
  );
}

export async function ask(token: string, wav: Uint8Array, language: Language): Promise<AskResult> {
  const form = new FormData();
  form.append('token', token);
  form.append('language', language);
  form.append('audio', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'question.wav');
  return read(await fetch('/api/ask', { method: 'POST', body: form }));
}

export function audioUrl(spoken: SpokenText): string {
  return `data:audio/wav;base64,${spoken.audio}`;
}
