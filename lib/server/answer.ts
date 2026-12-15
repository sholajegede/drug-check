import { generateText, Output, type LanguageModel, type UserContent } from 'ai';
import { z } from 'zod';
import type { AnswerSource, GreenbookRecord, PackReading } from '@/lib/types';

export const NOT_ON_RECORD =
  'That is not on the pack or in the NAFDAC documents, so I cannot answer it. Ask your pharmacist.';

const INSTRUCTIONS = `You answer questions about one medicine for someone holding its pack.
Use only these sources: PACK (the text printed on the pack), RECORD (its NAFDAC Greenbook entry)
and, when attached, the NAFDAC SmPC document for this product. They are all you know.
If the question asks whether the medicine is for something, say what the sources say it is for.
If that use is not listed, say the sources do not mention it and that a pharmacist should decide.
Never add doses, warnings, uses or advice that the sources do not state.
The SmPC is written for doctors. Put what it says into plain words a patient understands.
Answer in one to three short sentences, as you would say it aloud.
Set source to where the answer came from. If the sources do not answer the question at all,
set answerable to false.`;

const answerSchema = z.object({
  answerable: z.boolean(),
  answer: z.string().describe('The answer, or an empty string when answerable is false.'),
  source: z.enum(['pack', 'nafdac', 'both']).describe('pack: printed on the pack. nafdac: the record or SmPC.'),
});

export interface Context {
  reading: PackReading;
  record: GreenbookRecord | null;
}

export async function answer(
  model: LanguageModel,
  question: string,
  context: Context,
  smpc: Uint8Array | null,
): Promise<{ answerable: boolean; answer: string; source: AnswerSource }> {
  const content: UserContent = [];
  if (smpc) {
    content.push({
      type: 'file',
      data: smpc,
      mediaType: 'application/pdf',
      filename: 'nafdac-smpc.pdf',
      providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
    });
  }
  content.push({ type: 'text', text: question });

  const { output } = await generateText({
    model,
    system: `${INSTRUCTIONS}\n\nPACK:\n${JSON.stringify(context.reading)}\n\nRECORD:\n${JSON.stringify(context.record)}`,
    messages: [{ role: 'user', content }],
    output: Output.object({ schema: answerSchema }),
    temperature: 0,
    maxRetries: 1,
  });
  return output.answerable && output.answer.trim()
    ? { answerable: true, answer: output.answer.trim(), source: output.source }
    : { answerable: false, answer: NOT_ON_RECORD, source: null };
}
