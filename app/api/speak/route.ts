import type { ScanContext } from '@/lib/server/context';
import { scanSecret } from '@/lib/server/env';
import { fail, failFrom } from '@/lib/server/http';
import { voice } from '@/lib/server/models';
import { verify } from '@/lib/server/token';
import { isLanguage } from '@/lib/languages';
import type { SpokenText } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { token?: unknown; language?: unknown } | null;
  const context = verify<ScanContext>(body?.token, scanSecret());
  if (!context) return fail(401, 'This scan has expired. Scan the pack again.');
  const language = body?.language;
  if (!isLanguage(language)) return fail(400, 'Pick English, Pidgin, Yorùbá, Hausa or Igbo.');

  try {
    const v = voice();
    const text = await v.translate(context.script, 'en', language);
    const spoken: SpokenText = await v.speak(text, language);
    return Response.json(spoken);
  } catch (error) {
    return failFrom(error, 'Speaking');
  }
}
