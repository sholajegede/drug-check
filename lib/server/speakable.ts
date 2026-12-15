/** Short forms that are read letter by letter on purpose. */
const ACRONYMS = new Set(['NAFDAC', 'BP', 'USP', 'EP', 'IU', 'OTC', 'HIV', 'ORS', 'ACT', 'NRN', 'POM', 'SMPC']);
const UNITS: Record<string, string> = { MG: 'mg', MCG: 'mcg', ML: 'ml', KG: 'kg' };

/**
 * Packs print in capitals, and speech engines read a word in capitals as letters, so "DO NOT"
 * comes out as "D O N O T". Capital words become ordinary words, except real short forms.
 */
export function speakable(text: string, mode: 'name' | 'sentence'): string {
  const fixed = text.replace(/\b[A-Z][A-Z']+\b/g, (word) => {
    if (ACRONYMS.has(word)) return word;
    if (word in UNITS) return UNITS[word]!;
    if (!/[AEIOUY]/.test(word)) return word;
    const lower = word.toLowerCase();
    return mode === 'name' ? lower[0]!.toUpperCase() + lower.slice(1) : lower;
  });
  if (mode === 'name') return fixed;
  return fixed.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
}

/** Printed lines often have no full stop between them; each becomes its own sentence. */
export function sentences(text: string): string {
  return text
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((line) => (/[.!?:;]$/.test(line) ? line : `${line}.`))
    .join(' ');
}
