import { describe, expect, it } from 'vitest';
import { writeScript } from '@/lib/server/script';
import { judge } from '@/lib/server/verdict';
import { EMZOR, pack } from './fixtures';

const TODAY = new Date('2026-12-15T12:00:00Z');
const say = (reading = pack(), records = [EMZOR], nrn: string | null = '04-0411') =>
  writeScript({ ...reading, nrn }, judge(reading, records, nrn, TODAY));

describe('writeScript', () => {
  it('confirms a match and reads the printed directions and warnings', () => {
    const text = say();
    expect(text).toContain('NAFDAC number 04-0411 is registered to Emzor Paracetamol Tablet 500 mg');
    expect(text).toContain('from Emzor Pharmaceutical Industries Limited, and that matches this pack.');
    expect(text).toContain('The pack says: Adults: 2 tablets 3 times daily.');
    expect(text).toContain('Warning on the pack: Do not exceed the stated dose.');
    expect(text.endsWith('If you are not sure, ask your pharmacist.')).toBe(true);
  });

  it('names both sides of a mismatch', () => {
    const text = say(pack({ ingredients: [{ name: 'Amoxicillin', strength: '500mg' }] }));
    expect(text).toMatch(/^Be careful\. NAFDAC number 04-0411 is registered to .*but this pack says Amoxicillin 500mg/);
  });

  it('asks for a closer photo of an unclear number instead of calling it unlisted', () => {
    const text = say(pack({ nrnClear: false }), []);
    expect(text).toContain('could not read every character of the NAFDAC number');
    expect(text).not.toContain('Greenbook');
  });

  it('does not call an unlisted number fake', () => {
    const text = say(pack(), []);
    expect(text).toContain('That does not prove the product is fake');
    expect(text).toContain('Check the number there with the button on your screen.');
  });

  it('points to the scratch panel when the pack has one', () => {
    expect(say(pack({ scratchPanel: true, scratchShortCode: '38353' }))).toContain('text the code to 38353');
  });

  it('says nothing about directions the pack does not print', () => {
    expect(say(pack({ directions: null, warnings: null }))).not.toContain('The pack says');
  });

  it('cuts long printed text at a sentence', () => {
    const long = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} here.`).join(' ');
    const text = say(pack({ directions: long }));
    expect(text.length).toBeLessThan(1200);
    expect(text).toMatch(/here\. Warning on the pack/);
  });
});

describe('writeScript on shouted packs', () => {
  it('reads capital warnings as words, line by line', () => {
    const text = say(
      pack({
        productName: 'EMZOR PARACETAMOL',
        warnings: 'DO NOT USE IN PREGNANCY\nKEEP OUT OF REACH OF CHILDREN',
      }),
    );
    expect(text).toContain('This is Emzor Paracetamol.');
    expect(text).toContain('Warning on the pack: Do not use in pregnancy. Keep out of reach of children.');
  });
});

describe('writeScript with the uses on the pack', () => {
  it('says what the pack says the medicine is for', () => {
    expect(say(pack({ uses: 'For the relief of mild to moderate pain and fever' }))).toContain(
      'The pack says it is for: For the relief of mild to moderate pain and fever.',
    );
  });
});
