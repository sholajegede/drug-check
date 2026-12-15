import { describe, expect, it } from 'vitest';
import { frameCrop } from '@/lib/client/image';

describe('frameCrop', () => {
  it('maps the frame onto a camera picture that is cropped at the sides', () => {
    const crop = frameCrop({ width: 300, height: 400 }, { width: 1920, height: 1080 }, 0);
    expect(crop).toEqual({ x: 636, y: 151, width: 648, height: 691 });
  });

  it('maps the frame onto a portrait camera picture of the same shape', () => {
    const crop = frameCrop({ width: 300, height: 400 }, { width: 1500, height: 2000 }, 0);
    expect(crop).toEqual({ x: 150, y: 280, width: 1200, height: 1280 });
  });

  it('adds the margin and stays inside the picture', () => {
    const crop = frameCrop({ width: 300, height: 400 }, { width: 1500, height: 2000 }, 0.5);
    expect(crop).toEqual({ x: 0, y: 0, width: 1500, height: 2000 });
  });
});
