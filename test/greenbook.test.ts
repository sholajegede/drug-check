import { describe, expect, it, vi } from 'vitest';
import { GreenbookError, lookupNrn } from '@/lib/server/greenbook';
import { EMZOR, EMZOR_ROW } from './fixtures';

function respond(body: unknown, status = 200) {
  return vi.fn(async () =>
    typeof body === 'string'
      ? new Response(body, { status, headers: { 'content-type': 'text/html' } })
      : Response.json(body, { status }),
  );
}

describe('lookupNrn', () => {
  it('keeps only the exact number, because the Greenbook matches substrings', async () => {
    const fetchFn = respond({
      data: [{ ...EMZOR_ROW, NAFDAC: 'A4-100411' }, EMZOR_ROW, { ...EMZOR_ROW, NAFDAC: 'A6-0411' }],
    });
    const records = await lookupNrn('04-0411', fetchFn);
    expect(records).toEqual([EMZOR]);
  });

  it('asks the DataTables endpoint for the NRN column as an XHR', async () => {
    const fetchFn = respond({ data: [] });
    await lookupNrn('nafdac reg no a4 0411', fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    const params = new URL(url).searchParams;
    expect(params.get('columns[0][data]')).toBe('NAFDAC');
    expect(params.get('columns[0][search][value]')).toBe('A4-0411');
    expect((init.headers as Record<string, string>)['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('returns nothing for text that is not a registration number', async () => {
    const fetchFn = respond({ data: [] });
    expect(await lookupNrn('paracetamol', fetchFn)).toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('fails clearly when the Greenbook sends a page or an error', async () => {
    await expect(lookupNrn('04-0411', respond('<html></html>'))).rejects.toBeInstanceOf(GreenbookError);
    await expect(lookupNrn('04-0411', respond({}, 404))).rejects.toThrow('answered 404');
  });

  it('tries three times before giving up on a dropped connection or a server error', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(lookupNrn('04-0411', offline)).rejects.toThrow('Could not reach');
    expect(offline).toHaveBeenCalledTimes(3);
    const down = respond({}, 503);
    await expect(lookupNrn('04-0411', down)).rejects.toThrow('answered 503');
    expect(down).toHaveBeenCalledTimes(3);
  });

  it('recovers when a retry gets through', async () => {
    let calls = 0;
    const flaky = vi.fn(async () => {
      if (++calls === 1) throw new TypeError('fetch failed');
      return Response.json({ data: [EMZOR_ROW] });
    });
    expect(await lookupNrn('04-0411', flaky)).toEqual([EMZOR]);
  });
});
