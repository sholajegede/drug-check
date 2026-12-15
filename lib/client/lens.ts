/**
 * Focus, zoom and torch controls. Android Chrome exposes them on the camera track; Safari on
 * iPhone does not, but it focuses on its own. Every control is optional and fails quietly.
 */
interface LensCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  zoom?: { min: number; max: number; step: number };
  torch?: boolean;
}

type LensConstraint = MediaTrackConstraintSet & {
  focusMode?: string;
  pointsOfInterest?: Array<{ x: number; y: number }>;
  zoom?: number;
  torch?: boolean;
};

export interface Lens {
  canFocus: boolean;
  zoom: { min: number; max: number; step: number } | null;
  canTorch: boolean;
  focusAt(x: number, y: number): Promise<void>;
  setZoom(value: number): Promise<void>;
  setTorch(on: boolean): Promise<void>;
}

export async function openLens(track: MediaStreamTrack): Promise<Lens> {
  const caps = (track.getCapabilities?.() ?? {}) as LensCapabilities;
  const modes = caps.focusMode ?? [];
  const apply = (set: LensConstraint) =>
    track.applyConstraints({ advanced: [set as MediaTrackConstraintSet] }).catch(() => {});

  if (modes.includes('continuous')) await apply({ focusMode: 'continuous' });

  return {
    canFocus: modes.includes('single-shot') || modes.includes('continuous'),
    zoom: caps.zoom && caps.zoom.max > caps.zoom.min ? caps.zoom : null,
    canTorch: caps.torch === true,
    async focusAt(x, y) {
      if (modes.includes('single-shot')) {
        await apply({ focusMode: 'single-shot', pointsOfInterest: [{ x, y }] });
        if (modes.includes('continuous')) {
          setTimeout(() => void apply({ focusMode: 'continuous', pointsOfInterest: [{ x, y }] }), 1500);
        }
      } else if (modes.includes('continuous')) {
        await apply({ focusMode: 'continuous', pointsOfInterest: [{ x, y }] });
      }
    },
    setZoom: (value) => apply({ zoom: value }),
    setTorch: (on) => apply({ torch: on }),
  };
}
