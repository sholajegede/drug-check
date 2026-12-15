import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSmpcCache, isNafdacFile, loadSmpc } from '@/lib/server/smpc';

const URL_ = 'https://admin.greenbook.nafdac.gov.ng/uploadImage/smpc_files/2023/09/26/x.pdf';
const pdf = () => new Response(new TextEncoder().encode('%PDF-1.7 body'), { headers: { 'content-type': 'application/pdf' } });

describe('loadSmpc', () => {
  beforeEach(() => clearSmpcCache());

  it('only fetches PDFs from NAFDAC', async () => {
    expect(isNafdacFile(URL_)).toBe(true);
    expect(isNafdacFile('https://example.com/x.pdf')).toBe(false);
    expect(isNafdacFile('http://admin.greenbook.nafdac.gov.ng/x.pdf')).toBe(false);
    const fetchFn = vi.fn();
    expect(await loadSmpc('https://example.com/x.pdf', fetchFn)).toBeNull();
    expect(await loadSmpc(null, fetchFn)).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('downloads once and reuses the file', async () => {
    const fetchFn = vi.fn(async () => pdf());
    const first = await loadSmpc(URL_, fetchFn);
    const second = await loadSmpc(URL_, fetchFn);
    expect(new TextDecoder().decode(first!)).toBe('%PDF-1.7 body');
    expect(second).toBe(first);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('gives up quietly on errors and pages that are not PDFs, and tries again later', async () => {
    const html = vi.fn(async () => new Response('<html>not found</html>'));
    expect(await loadSmpc(URL_, html)).toBeNull();
    const offline = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    expect(await loadSmpc(URL_, offline)).toBeNull();
    expect(await loadSmpc(URL_, vi.fn(async () => new Response('', { status: 404 })))).toBeNull();
    expect(await loadSmpc(URL_, vi.fn(async () => pdf()))).not.toBeNull();
  });
});
