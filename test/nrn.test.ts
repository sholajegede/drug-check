import { describe, expect, it } from 'vitest';
import { normalizeNrn } from '@/lib/server/nrn';

describe('normalizeNrn', () => {
  it.each([
    ['04-0411', '04-0411'],
    ['NAFDAC Reg. No: A4-100411', 'A4-100411'],
    ['nafdac reg no. a4 0411', 'A4-0411'],
    ['A4–0411', 'A4-0411'],
    ['NRN: 04 - 0411', '04-0411'],
    ['A11-0123L', 'A11-0123L'],
  ])('reads %s', (raw, expected) => {
    expect(normalizeNrn(raw)).toBe(expected);
  });

  it.each([null, '', 'Paracetamol 500mg', '040411', 'A4-12'])('rejects %s', (raw) => {
    expect(normalizeNrn(raw)).toBeNull();
  });
});
