import type { PackReading, Verdict } from '@/lib/types';
import { sentences, speakable } from './speakable';

const MAX_PRINTED = 600;
const MAX_USES = 300;

/**
 * Writes what the app says aloud, in plain English, from the verdict and the printed text only.
 * It is a template, not a model, so nothing is said that the pack or the record does not hold.
 */
export function writeScript(reading: PackReading, verdict: Verdict): string {
  const lines: string[] = [];
  const record = verdict.record;
  const printedName = reading.productName ? speakable(reading.productName, 'name') : null;
  const name = printedName ?? record?.productName ?? 'this medicine';

  switch (verdict.kind) {
    case 'unreadable':
      return 'I could not read this pack. Take another photo in good light, close to the label.';
    case 'no_number':
      lines.push(
        `I could not find a NAFDAC number on ${name}. Take another photo that shows the number, or ask your pharmacist.`,
      );
      break;
    case 'lookup_failed':
      lines.push(
        `I could not reach the NAFDAC Greenbook just now, so ${name} is not checked yet. Try again in a minute.`,
      );
      break;
    case 'unclear_number':
      lines.push(
        `I could not read every character of the NAFDAC number on ${name} clearly, so I have not checked it. Take a closer photo of the number in good light, without glare.`,
      );
      break;
    case 'not_listed':
      lines.push(
        `I could not find NAFDAC number ${reading.nrn} in the NAFDAC Greenbook, which lists registered drugs. That does not prove the product is fake, because NAFDAC keeps a bigger register of all the products it approves. Check the number there with the button on your screen. If it is not there either, do not use it. Show it to your pharmacist and report it to NAFDAC.`,
      );
      break;
    case 'mismatch':
      lines.push(
        `Be careful. NAFDAC number ${record!.nrn} is registered to ${describe(record!.productName, record!.ingredient, record!.strength)}, but this pack says ${packContents(reading)}. Show it to a pharmacist before you use it, and report it to NAFDAC.`,
      );
      break;
    case 'match':
      lines.push(
        `This is ${name}. NAFDAC number ${record!.nrn} is registered to ${describe(record!.productName, record!.ingredient, record!.strength)}${record!.applicant ? `, from ${record!.applicant}` : ''}, and that matches this pack.`,
      );
      break;
  }

  if (verdict.registrationActive === false && record?.status) {
    lines.push(`The Greenbook shows this registration as ${record.status.toLowerCase()}.`);
  }
  if (verdict.packExpired) lines.push('The expiry date on this pack has passed. Do not use it.');
  if (reading.uses) lines.push(`The pack says it is for: ${trim(reading.uses, MAX_USES)}`);
  if (reading.directions) lines.push(`The pack says: ${trim(reading.directions)}`);
  if (reading.warnings) lines.push(`Warning on the pack: ${trim(reading.warnings)}`);
  if (reading.scratchPanel) {
    lines.push(
      reading.scratchShortCode
        ? `This pack has a scratch panel. Scratch it and text the code to ${reading.scratchShortCode} to check it.`
        : 'This pack has a scratch panel. Scratch it and text the code to the number printed beside it to check it.',
    );
  }
  lines.push('If you are not sure, ask your pharmacist.');
  return lines.join(' ');
}

function describe(product: string, ingredient: string, strength: string | null): string {
  const contents = [ingredient, strength].filter(Boolean).join(' ');
  return contents && !product.toLowerCase().includes(ingredient.toLowerCase())
    ? `${product}, ${contents}`
    : [product, strength].filter(Boolean).join(' ');
}

function packContents(reading: PackReading): string {
  const parts = reading.ingredients.map((i) =>
    [speakable(i.name, 'name'), i.strength].filter(Boolean).join(' '),
  );
  if (parts.length > 0) return parts.join(' and ');
  return reading.productName ? speakable(reading.productName, 'name') : 'something else';
}

function trim(text: string, max = MAX_PRINTED): string {
  const flat = speakable(sentences(text), 'sentence');
  if (flat.length <= max) return /[.!?]$/.test(flat) ? flat : `${flat}.`;
  const cut = flat.slice(0, max);
  const end = cut.lastIndexOf('. ');
  return end > max / 3 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}
