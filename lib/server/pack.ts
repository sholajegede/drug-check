import { generateText, Output, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { PackReading } from '@/lib/types';

const readingSchema = z.object({
  legible: z
    .boolean()
    .describe('False when the photo is not a medicine pack or too blurred to read.'),
  nrn: z
    .string()
    .nullable()
    .describe('The NAFDAC registration number exactly as printed, such as "A4-0411". Null if absent.'),
  nrnClear: z
    .boolean()
    .describe(
      'True only when you can read every character of the NAFDAC number with certainty. False when any character is blurred, cut off, creased or hidden by glare, even if you can guess it.',
    ),
  productName: z.string().nullable().describe('Brand or product name as printed.'),
  ingredients: z
    .array(
      z.object({
        name: z.string().describe('Active ingredient name as printed.'),
        strength: z.string().nullable().describe('Its strength as printed, such as "500 mg".'),
      }),
    )
    .describe('Active ingredients printed on the pack. Empty if none are printed.'),
  manufacturer: z
    .string()
    .nullable()
    .describe('Name of the manufacturer or marketing company as printed, without its address.'),
  expiry: z
    .string()
    .nullable()
    .describe('Expiry date as YYYY-MM, or YYYY-MM-DD when a day is printed. Null if absent.'),
  uses: z
    .string()
    .nullable()
    .describe('What the pack says the medicine is for (indications), copied word for word. Null if absent.'),
  directions: z
    .string()
    .nullable()
    .describe('Dosage or directions for use, copied word for word from the pack, one printed line per line. Null if absent.'),
  warnings: z
    .string()
    .nullable()
    .describe('Warnings or cautions, copied word for word from the pack, one printed line per line. Null if absent.'),
  otherText: z
    .string()
    .nullable()
    .describe(
      'Every other readable line on the pack that the fields above do not hold, such as side effects, storage and composition, copied word for word, one printed line per line. Null if none.',
    ),
  scratchPanel: z
    .boolean()
    .describe('True when the pack has a scratch-off authentication panel (MAS).'),
  scratchShortCode: z
    .string()
    .nullable()
    .describe('The short code printed beside the scratch panel for the SMS, such as "38353".'),
});

const INSTRUCTIONS = `You read photos of medicine packs sold in Nigeria.
Copy what is printed. Never guess, complete or correct text you cannot read: use null instead.
Never add dosage or warnings that are not printed on the pack.`;

export async function readPack(
  model: LanguageModel,
  image: Uint8Array,
  mediaType: string,
): Promise<PackReading> {
  const { output } = await generateText({
    model,
    system: INSTRUCTIONS,
    output: Output.object({ schema: readingSchema }),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', image, mediaType },
          { type: 'text', text: 'Read this pack.' },
        ],
      },
    ],
    temperature: 0,
    maxRetries: 1,
  });
  return output;
}
