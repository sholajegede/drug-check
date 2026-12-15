const MAX_SIDE = 2000;

/** The framing box on the viewfinder, as fractions of its width and height. */
export const FRAME = { top: 0.14, right: 0.1, bottom: 0.22, left: 0.1 } as const;

export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Works out which part of the camera frame sits under the framing box. The preview uses
 * object-fit: cover, so the video is scaled up and trimmed to fill the box; this undoes that.
 * Sending only this part keeps the small print sharp instead of shrinking the whole scene.
 */
export function frameCrop(
  view: { width: number; height: number },
  video: { width: number; height: number },
  margin = 0.04,
): Crop {
  const scale = Math.max(view.width / video.width, view.height / video.height);
  const offsetX = (video.width * scale - view.width) / 2;
  const offsetY = (video.height * scale - view.height) / 2;
  const left = Math.max(0, FRAME.left - margin) * view.width;
  const top = Math.max(0, FRAME.top - margin) * view.height;
  const right = Math.min(1, 1 - FRAME.right + margin) * view.width;
  const bottom = Math.min(1, 1 - FRAME.bottom + margin) * view.height;
  const x = Math.max(0, (left + offsetX) / scale);
  const y = Math.max(0, (top + offsetY) / scale);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(Math.min(video.width - x, (right - left) / scale)),
    height: Math.round(Math.min(video.height - y, (bottom - top) / scale)),
  };
}

/** Draws a camera frame, or part of it, or a picked photo as a JPEG at most 2000 px long. */
export async function toJpeg(source: HTMLVideoElement | Blob, crop?: Crop): Promise<Blob> {
  const bitmap =
    source instanceof Blob
      ? await createImageBitmap(source, { imageOrientation: 'from-image' })
      : crop
        ? await createImageBitmap(source, crop.x, crop.y, crop.width, crop.height)
        : await createImageBitmap(source);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the photo'))),
      'image/jpeg',
      0.9,
    ),
  );
}
