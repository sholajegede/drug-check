import type { GreenbookRecord } from '@/lib/types';
import { normalizeNrn } from './nrn';

const GREENBOOK_URL = 'https://greenbook.nafdac.gov.ng/';
const TIMEOUT_MS = 12_000;
const ATTEMPTS = 3;
const RETRY_DELAY_MS = 800;

export class GreenbookError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'GreenbookError';
  }
}

interface Row {
  NAFDAC?: string | null;
  product_name?: string | null;
  strength?: string | null;
  status?: string | null;
  approval_date?: string | null;
  expiry_date?: string | null;
  smpc?: string | null;
  ingredient?: { ingredient_name?: string | null; synonym?: string | null } | null;
  form?: { name?: string | null } | null;
  route?: { name?: string | null } | null;
  applicant?: { name?: string | null } | null;
  product_category?: { name?: string | null } | null;
}

/**
 * Looks a registration number up in the NAFDAC Greenbook. The Greenbook has no API: its search
 * page loads results from a DataTables endpoint, and the NRN column matches any number that
 * contains the text, so rows are filtered to the exact number here.
 */
export async function lookupNrn(
  nrn: string,
  fetchFn: typeof fetch = fetch,
): Promise<GreenbookRecord[]> {
  const wanted = normalizeNrn(nrn);
  if (!wanted) return [];

  const params = new URLSearchParams({
    draw: '1',
    start: '0',
    length: '25',
    'columns[0][data]': 'NAFDAC',
    'columns[0][name]': 'NAFDAC',
    'columns[0][searchable]': 'true',
    'columns[0][search][value]': wanted,
  });

  const response = await fetchWithRetry(`${GREENBOOK_URL}?${params}`, fetchFn);

  let body: { data?: Row[] };
  try {
    body = (await response.json()) as { data?: Row[] };
  } catch (error) {
    throw new GreenbookError('The NAFDAC Greenbook sent a page instead of results', { cause: error });
  }

  return (body.data ?? [])
    .filter((row) => normalizeNrn(row.NAFDAC) === wanted)
    .map((row) => toRecord(row, wanted));
}

/** Phone hotspots and the Greenbook both drop requests now and then, so try a few times. */
async function fetchWithRetry(url: string, fetchFn: typeof fetch): Promise<Response> {
  let last: GreenbookError | undefined;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * (attempt - 1)));
    try {
      const response = await fetchFn(url, {
        headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: 'no-store',
      });
      if (response.ok) return response;
      last = new GreenbookError(`The NAFDAC Greenbook answered ${response.status}`);
      if (response.status < 500 && response.status !== 429) throw last;
    } catch (error) {
      if (error instanceof GreenbookError) throw error;
      last = new GreenbookError('Could not reach the NAFDAC Greenbook', { cause: error });
    }
  }
  throw last!;
}

function toRecord(row: Row, nrn: string): GreenbookRecord {
  return {
    nrn,
    productName: cleanName(row.product_name ?? ''),
    ingredient: clean(row.ingredient?.ingredient_name) ?? '',
    synonym: clean(row.ingredient?.synonym),
    strength: clean(row.strength),
    form: clean(row.form?.name),
    route: clean(row.route?.name),
    applicant: clean(row.applicant?.name),
    category: clean(row.product_category?.name),
    status: clean(row.status),
    approvalDate: clean(row.approval_date),
    expiryDate: clean(row.expiry_date),
    smpcUrl: clean(row.smpc),
  };
}

function clean(value: string | null | undefined): string | null {
  const text = value?.replace(/\s+/g, ' ').trim();
  return text && text !== 'NA' ? decodeEntities(text) : null;
}

/** Greenbook names carry editor marks such as `**` and `## (check description)`. */
function cleanName(value: string): string {
  return (clean(value) ?? '')
    .replace(/#+\s*\(check description\)/i, '')
    .replace(/[*#]+/g, '')
    .trim();
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#0*39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}
