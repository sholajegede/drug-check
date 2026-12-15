const HOST = 'admin.greenbook.nafdac.gov.ng';
const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 20_000;
const CACHE_SIZE = 30;

const cache = new Map<string, Promise<Uint8Array | null>>();

/**
 * Downloads the SmPC (summary of product characteristics) that NAFDAC links from a Greenbook
 * record: the official document with the uses, doses, side effects and warnings. Only NAFDAC's
 * own file host is fetched. Returns null when the file is missing, too big or not a PDF, so a
 * question can still be answered from the pack alone.
 */
export function loadSmpc(url: string | null, fetchFn: typeof fetch = fetch): Promise<Uint8Array | null> {
  if (!url || !isNafdacFile(url)) return Promise.resolve(null);
  const cached = cache.get(url);
  if (cached) {
    cache.delete(url);
    cache.set(url, cached);
    return cached;
  }
  const pending = download(url, fetchFn).then((file) => {
    if (!file) cache.delete(url);
    return file;
  });
  cache.set(url, pending);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  return pending;
}

export function isNafdacFile(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === HOST && parsed.pathname.endsWith('.pdf');
  } catch {
    return false;
  }
}

async function download(url: string, fetchFn: typeof fetch): Promise<Uint8Array | null> {
  try {
    const response = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    const size = Number(response.headers.get('content-length'));
    if (size > MAX_BYTES) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const isPdf = bytes.length > 4 && String.fromCharCode(...bytes.subarray(0, 4)) === '%PDF';
    return isPdf && bytes.length <= MAX_BYTES ? bytes : null;
  } catch (error) {
    console.error('SmPC download failed:', url, (error as Error).message);
    return null;
  }
}

export function clearSmpcCache(): void {
  cache.clear();
}
