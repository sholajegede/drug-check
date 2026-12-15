import { describe, expect, it } from 'vitest';
import { downsample, encodeWav } from '@/lib/client/wav';

describe('encodeWav', () => {
  it('writes a 16-bit mono header and clamps samples', () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]), 16_000);
    const view = new DataView(wav.buffer);
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(wav.slice(8, 12))).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(8);
    expect([0, 1, 2, 3].map((i) => view.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32768, 32767]);
  });
});

describe('downsample', () => {
  it('averages windows to the lower rate', () => {
    const out = downsample(new Float32Array([0, 0, 0, 1, 1, 1]), 48_000, 16_000);
    expect(Array.from(out)).toEqual([0, 1]);
  });

  it('leaves audio alone when it is already at or below the rate', () => {
    const input = new Float32Array([0.5]);
    expect(downsample(input, 16_000, 16_000)).toBe(input);
  });
});
