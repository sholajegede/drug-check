import { answer } from '@/lib/server/answer';
import { keytermsFor, type ScanContext } from '@/lib/server/context';
import { scanSecret } from '@/lib/server/env';
import { loadSmpc } from '@/lib/server/smpc';
import { fail, failFrom } from '@/lib/server/http';
import { claude, voice } from '@/lib/server/models';
import { verify } from '@/lib/server/token';
import { isLanguage, type Language } from '@/lib/languages';
import type { AskResult } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  const context = verify<ScanContext>(form?.get('token'), scanSecret());
  if (!context) return fail(401, 'This scan has expired. Scan the pack again.');
  const audio = form?.get('audio');
  if (!(audio instanceof File) || audio.size === 0) return fail(400, 'Send the question as "audio".');
  if (audio.size > MAX_AUDIO_BYTES) return fail(413, 'Keep the question under a minute.');
  const chosen = form?.get('language');
  const fallback: Language = isLanguage(chosen) ? chosen : 'en';

  try {
    const v = voice();
    const smpc = loadSmpc(context.record?.smpcUrl ?? null);
    const heard = await v.listen(new Uint8Array(await audio.arrayBuffer()), keytermsFor(context));
    if (heard.text.replace(/[^\p{L}\p{N}]/gu, '').length < 4) {
      return fail(422, 'I did not catch that. Tap and ask again.');
    }

    const language = heard.language ?? fallback;
    const questionEnglish = await v.translate(heard.text, language, 'en');
    const smpcFile = await smpc;
    const reply = await answer(claude(), questionEnglish, context, smpcFile);
    const spoken = await v.speak(await v.translate(reply.answer, 'en', language), language);

    const result: AskResult = {
      question: heard.text,
      questionEnglish,
      questionLanguage: language,
      answerable: reply.answerable,
      source: reply.source,
      answerEnglish: reply.answer,
      answer: spoken,
    };
    return Response.json(result);
  } catch (error) {
    return failFrom(error, 'Answering');
  }
}
