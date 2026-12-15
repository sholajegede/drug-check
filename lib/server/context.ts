import type { GreenbookRecord, PackReading } from '@/lib/types';

export interface ScanContext {
  script: string;
  reading: PackReading;
  record: GreenbookRecord | null;
}

/** Words the transcriber should expect when someone asks about this pack. */
export function keytermsFor({ reading, record }: ScanContext): string[] {
  const terms = [
    reading.productName,
    record?.productName,
    record?.ingredient,
    record?.synonym,
    ...reading.ingredients.map((i) => i.name),
  ];
  return [...new Set(terms.filter((t): t is string => Boolean(t?.trim())).map((t) => t.trim()))];
}
