import { describe, expect, it } from 'vitest';
import { amounts, isExpired, judge } from '@/lib/server/verdict';
import { EMZOR, pack } from './fixtures';

const TODAY = new Date('2026-12-15T12:00:00Z');

describe('judge', () => {
  it('matches when the ingredient and strength agree', () => {
    const verdict = judge(pack(), [EMZOR], '04-0411', TODAY);
    expect(verdict).toMatchObject({ kind: 'match', record: EMZOR, differences: [], registrationActive: true });
  });

  it('accepts the synonym on the pack', () => {
    const reading = pack({ ingredients: [{ name: 'Acetaminophen', strength: '0.5 g' }] });
    expect(judge(reading, [EMZOR], '04-0411', TODAY).kind).toBe('match');
  });

  it('flags a real number printed on a different medicine', () => {
    const reading = pack({ productName: 'Amoxil', ingredients: [{ name: 'Amoxicillin', strength: '500mg' }] });
    const verdict = judge(reading, [EMZOR], '04-0411', TODAY);
    expect(verdict).toMatchObject({ kind: 'mismatch', differences: ['ingredient'] });
  });

  it('flags a different strength', () => {
    const reading = pack({ ingredients: [{ name: 'Paracetamol', strength: '1000 mg' }] });
    expect(judge(reading, [EMZOR], '04-0411', TODAY).differences).toEqual(['strength']);
  });

  it('does not call it a mismatch when the pack prints no ingredient or strength', () => {
    const reading = pack({ productName: null, ingredients: [] });
    expect(judge(reading, [EMZOR], '04-0411', TODAY).kind).toBe('match');
  });

  it('checks every ingredient of a combination', () => {
    const record = { ...EMZOR, ingredient: 'Artemether/Lumefantrine', synonym: null, strength: '80/480 mg' };
    const both = pack({
      ingredients: [
        { name: 'Artemether', strength: '80 mg' },
        { name: 'Lumefantrine', strength: '480 mg' },
      ],
    });
    const one = pack({ productName: 'Coartem', ingredients: [{ name: 'Artemether', strength: '80 mg' }] });
    expect(judge(both, [record], '04-0411', TODAY).kind).toBe('match');
    expect(judge(one, [record], '04-0411', TODAY).differences).toContain('ingredient');
  });

  it('picks the closest record when a number has several', () => {
    const syrup = { ...EMZOR, productName: 'Emzor Paracetamol Syrup', strength: '125 mg/5 ml' };
    expect(judge(pack(), [syrup, EMZOR], '04-0411', TODAY).record).toBe(EMZOR);
  });

  it('reports the states before a comparison', () => {
    expect(judge(pack({ legible: false }), [], null, TODAY).kind).toBe('unreadable');
    expect(judge(pack(), [], null, TODAY).kind).toBe('no_number');
    expect(judge(pack(), null, '04-0411', TODAY).kind).toBe('lookup_failed');
    expect(judge(pack(), [], '04-0411', TODAY).kind).toBe('not_listed');
  });

  it('asks for a closer photo instead of a verdict when the number is not clear', () => {
    const blurred = pack({ nrnClear: false });
    expect(judge(blurred, [], '04-0411', TODAY).kind).toBe('unclear_number');
    const other = pack({ nrnClear: false, ingredients: [{ name: 'Amoxicillin', strength: '250 mg' }] });
    expect(judge(other, [EMZOR], '04-0411', TODAY).kind).toBe('unclear_number');
    expect(judge(blurred, [EMZOR], '04-0411', TODAY).kind).toBe('match');
  });

  it('notes an inactive registration and an expired pack', () => {
    const verdict = judge(pack({ expiry: '2026-11' }), [{ ...EMZOR, status: 'Ongoing Renewal' }], '04-0411', TODAY);
    expect(verdict).toMatchObject({ kind: 'match', registrationActive: false, packExpired: true });
  });
});

describe('amounts', () => {
  it('compares masses in milligrams and carries units back', () => {
    expect(amounts('500 mg')).toEqual(['500mg']);
    expect(amounts('0.5g')).toEqual(['500mg']);
    expect(amounts('80/480 mg')).toEqual(['80mg', '480mg']);
    expect(amounts('125 mg/5 ml')).toEqual(['125mg', '5ml']);
    expect(amounts(null)).toEqual([]);
  });
});

describe('isExpired', () => {
  it('treats a month as running to its end', () => {
    expect(isExpired('2026-12', TODAY)).toBe(false);
    expect(isExpired('2026-11', TODAY)).toBe(true);
    expect(isExpired('2026-12-15', TODAY)).toBe(false);
    expect(isExpired('2026-12-14', TODAY)).toBe(true);
    expect(isExpired('soon', TODAY)).toBe(false);
  });
});
