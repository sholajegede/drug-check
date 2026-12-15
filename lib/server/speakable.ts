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

const BULLET = /^[-•·*–]\s*/;

/**
 * Packs print a list as separate lines with no full stops, and wrap long sentences across lines.
 * A line ends a sentence when the next one starts a new item (a bullet or a capital letter);
 * otherwise the two are joined, so "and (or) abnormal flora" stays with the line before it.
 */
export function sentences(text: string): string {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  let out = '';
  lines.forEach((raw, i) => {
    const line = raw.replace(BULLET, '');
    const next = lines[i + 1];
    out += line;
    if (!next) return;
    const startsItem = BULLET.test(next) || /^[A-Z0-9]/.test(next);
    const ends = /[.!?;:]$/.test(line);
    out += startsItem && !ends && !/[,(-]$/.test(line) ? '. ' : ' ';
  });
  return out.replace(/:\./g, ':');
}
