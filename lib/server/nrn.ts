const SEPARATORS = /[\s\-‐‑‒–—―−_./]+/g;
const SHAPE = /^([A-Z]?\d{1,2})-(\d{4,6}[A-Z]?)$/;

/**
 * Brings a NAFDAC registration number to the form the Greenbook stores, such as `04-0411` or
 * `A4-100411`. Returns null when the text is not shaped like one.
 */
export function normalizeNrn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = raw
    .toUpperCase()
    .replace(/\b(NAFDAC|REG(ISTRATION)?|NO|NUMBER|NRN)\b\.?|[:#]/g, ' ')
    .trim()
    .replace(SEPARATORS, '-')
    .replace(/^-+|-+$/g, '');
  const match = SHAPE.exec(text);
  return match ? `${match[1]}-${match[2]}` : null;
}
