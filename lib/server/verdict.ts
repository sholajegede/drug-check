import type { GreenbookRecord, PackReading, Verdict } from '@/lib/types';

const SPLIT = /\s*(?:\/|\+|&|,|;|\band\b)\s*/i;

/**
 * Compares what the pack says with what NAFDAC registered under the number printed on it.
 * A registered number alone proves nothing, because a fake pack can print a real one.
 */
export function judge(
  reading: PackReading,
  records: GreenbookRecord[] | null,
  nrn: string | null,
  today: Date = new Date(),
): Verdict {
  const packExpired = isExpired(reading.expiry, today);
  const unchecked = (kind: Verdict['kind']): Verdict => ({
    kind,
    packExpired,
    differences: [],
    record: null,
    registrationActive: null,
  });

  if (!reading.legible) return unchecked('unreadable');
  if (!nrn) return unchecked('no_number');
  if (records === null) return unchecked('lookup_failed');
  if (records.length === 0) return unchecked(reading.nrnClear ? 'not_listed' : 'unclear_number');

  const scored = records.map((record) => ({ record, differences: compare(reading, record) }));
  scored.sort((a, b) => a.differences.length - b.differences.length);
  const best = scored[0]!;

  // A misread number can belong to some other medicine, so only a clear number can prove a mismatch.
  if (best.differences.length > 0 && !reading.nrnClear) return unchecked('unclear_number');

  return {
    kind: best.differences.length === 0 ? 'match' : 'mismatch',
    record: best.record,
    differences: best.differences,
    packExpired,
    registrationActive: best.record.status ? /^active$/i.test(best.record.status) : null,
  };
}

function compare(reading: PackReading, record: GreenbookRecord): Verdict['differences'] {
  const differences: Verdict['differences'] = [];
  const packNames = reading.ingredients.map((i) => letters(i.name)).filter(Boolean);
  const nameText = letters(reading.productName ?? '');

  const registered = record.ingredient.split(SPLIT).map(letters).filter(Boolean);
  const synonyms = (record.synonym ?? '').split(SPLIT).map(letters).filter(Boolean);
  const found = (wanted: string, index: number) => {
    const alias = synonyms[index];
    return [wanted, alias].some((name) =>
      !name
        ? false
        : packNames.length > 0
          ? packNames.some((p) => p.includes(name) || name.includes(p))
          : nameText.includes(name),
    );
  };
  const packSaysSomething = packNames.length > 0 || nameText.length > 0;
  if (packSaysSomething && registered.length > 0 && !registered.every(found)) {
    differences.push('ingredient');
  }

  const recordAmounts = amounts(record.strength);
  const packAmounts = amounts(reading.ingredients.map((i) => i.strength ?? '').join(' '));
  if (
    recordAmounts.length > 0 &&
    packAmounts.length > 0 &&
    !recordAmounts.every((amount) => packAmounts.includes(amount))
  ) {
    differences.push('strength');
  }

  return differences;
}

function letters(text: string): string {
  return text.toLowerCase().replace(/[^a-z]/g, '');
}

const UNIT_TO_MG: Record<string, number> = { g: 1000, mg: 1, mcg: 0.001, µg: 0.001, ug: 0.001 };

/**
 * Every amount in a strength as comparable strings, masses in milligrams. A number without a
 * unit takes the next unit, so `80/480 mg` reads as 80 mg and 480 mg.
 */
export function amounts(text: string | null | undefined): string[] {
  if (!text) return [];
  const parts = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(mg|mcg|µg|ug|g|ml|iu|%)?/gi)].map(
    ([, number, unit]) => ({ value: Number(number!.replace(',', '.')), unit: unit?.toLowerCase() }),
  );
  for (let i = parts.length - 2; i >= 0; i--) {
    if (!parts[i]!.unit) parts[i]!.unit = parts[i + 1]!.unit;
  }
  return parts.map(({ value, unit }) =>
    unit && unit in UNIT_TO_MG
      ? `${round(value * UNIT_TO_MG[unit]!)}mg`
      : `${round(value)}${unit ?? ''}`,
  );
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Packs print expiry as a month (`03/2027`, `MAR 2027`) or a day. A month runs to its end. */
export function isExpired(expiry: string | null, today: Date): boolean {
  if (!expiry) return false;
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(expiry.trim());
  if (!match) return false;
  const [, year, month, day] = match;
  const end = day
    ? new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + 1))
    : new Date(Date.UTC(Number(year), Number(month), 1));
  return today.getTime() >= end.getTime();
}
