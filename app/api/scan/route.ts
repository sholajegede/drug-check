import { scanSecret } from '@/lib/server/env';
import { GreenbookError, lookupNrn } from '@/lib/server/greenbook';
import { fail, failFrom } from '@/lib/server/http';
import { claude } from '@/lib/server/models';
import { normalizeNrn } from '@/lib/server/nrn';
import { readPack } from '@/lib/server/pack';
import { loadSmpc } from '@/lib/server/smpc';
import { writeScript } from '@/lib/server/script';
import { sign } from '@/lib/server/token';
import { judge } from '@/lib/server/verdict';
import type { ScanContext } from '@/lib/server/context';
import type { GreenbookRecord, PackReading, ScanResult } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  const image = form?.get('image');
  if (!(image instanceof File)) return fail(400, 'Send the photo as "image".');
  if (!IMAGE_TYPES.has(image.type)) return fail(415, 'Send a JPEG, PNG or WebP photo.');
  if (image.size > MAX_IMAGE_BYTES) return fail(413, 'The photo is larger than 8 MB.');

  let reading: PackReading;
  try {
    reading = await readPack(claude(), new Uint8Array(await image.arrayBuffer()), image.type);
  } catch (error) {
    return failFrom(error, 'Reading the pack');
  }

  const nrn = reading.legible ? normalizeNrn(reading.nrn) : null;
  let records: GreenbookRecord[] | null = [];
  if (nrn) {
    try {
      records = await lookupNrn(nrn);
    } catch (error) {
      if (!(error instanceof GreenbookError)) throw error;
      console.error('Greenbook lookup failed:', error.cause ?? error.message);
      records = null;
    }
  }

  const verdict = judge(reading, records, nrn);
  void loadSmpc(verdict.record?.smpcUrl ?? null);
  const script = writeScript({ ...reading, nrn: nrn ?? reading.nrn }, verdict);
  const context: ScanContext = { script, reading, record: verdict.record };
  const result: ScanResult = {
    reading: { ...reading, nrn: nrn ?? reading.nrn },
    verdict,
    script,
    token: sign(context, scanSecret()),
  };
  return Response.json(result);
}
