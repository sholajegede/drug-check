import { describe, expect, it } from 'vitest';
import { sentences, speakable } from '@/lib/server/speakable';

describe('speakable', () => {
  it('turns shouted pack text into words a voice reads as words', () => {
    expect(speakable('DO NOT USE IN PREGNANCY. KEEP OUT OF REACH OF CHILDREN.', 'sentence')).toBe(
      'Do not use in pregnancy. Keep out of reach of children.',
    );
  });

  it('keeps real short forms and writes units in lower case', () => {
    expect(speakable('PARACETAMOL BP 500 MG. NAFDAC REG NO', 'sentence')).toBe('Paracetamol BP 500 mg. NAFDAC reg no');
  });

  it('fixes capital words inside normal text', () => {
    expect(speakable('Do NOT exceed the stated dose.', 'sentence')).toBe('Do not exceed the stated dose.');
  });

  it('writes names in title case', () => {
    expect(speakable('EMZOR PARACETAMOL', 'name')).toBe('Emzor Paracetamol');
    expect(speakable('Lonart DS', 'name')).toBe('Lonart DS');
  });
});

describe('sentences', () => {
  it('ends each printed line as a sentence', () => {
    expect(sentences('DO NOT USE IN PREGNANCY\nKEEP OUT OF REACH OF CHILDREN')).toBe(
      'DO NOT USE IN PREGNANCY. KEEP OUT OF REACH OF CHILDREN.',
    );
    expect(sentences('Adults: 2 tablets.\n\nChildren: ask a doctor')).toBe('Adults: 2 tablets. Children: ask a doctor.');
  });
});
