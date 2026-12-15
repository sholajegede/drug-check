'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type Crop, FRAME, frameCrop } from '@/lib/client/image';
import { type Lens, openLens } from '@/lib/client/lens';

const noop = () => () => {};
/** Browsers hide the camera API on plain http, except on localhost. */
const hasNoCamera = () => !navigator.mediaDevices;

/**
 * A camera facing the user (a laptop webcam) is shown mirrored, the way people expect to see
 * themselves. Only the preview flips: the photo sent for reading is never mirrored.
 */
function facesUser(track: MediaStreamTrack | undefined): boolean {
  const facing = track?.getSettings().facingMode;
  if (facing) return facing === 'user';
  return !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
}

interface Props {
  onCapture: (source: HTMLVideoElement | Blob, crop?: Crop) => void;
  error?: string;
}

export function Camera({ onCapture, error }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [denied, setDenied] = useState(false);
  const [lens, setLens] = useState<Lens | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [torch, setTorch] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [ring, setRing] = useState<{ x: number; y: number; id: number } | null>(null);
  const unsupported = useSyncExternalStore(noop, hasNoCamera, () => false);
  const blocked = denied || unsupported;

  useEffect(() => {
    if (!navigator.mediaDevices) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        // Ask for the sharpest picture the back camera gives; the small print needs the pixels.
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (!video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        const track = s.getVideoTracks()[0];
        const opened = track ? await openLens(track) : null;
        if (cancelled) return;
        setLens(opened);
        setMirrored(facesUser(track));
        setZoom(opened?.zoom?.min ?? null);
        setLive(true);
      })
      .catch(() => setDenied(true));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function focus(event: React.PointerEvent<HTMLDivElement>) {
    if (!live || !view.current || !video.current) return;
    const box = view.current.getBoundingClientRect();
    const shown = event.clientX - box.left;
    const x = mirrored ? box.width - shown : shown;
    const y = event.clientY - box.top;
    setRing({ x: shown, y, id: Date.now() });
    if (!lens?.canFocus) return;
    const { videoWidth: vw, videoHeight: vh } = video.current;
    const scale = Math.max(box.width / vw, box.height / vh);
    const px = (x + (vw * scale - box.width) / 2) / scale / vw;
    const py = (y + (vh * scale - box.height) / 2) / scale / vh;
    void lens.focusAt(Math.min(1, Math.max(0, px)), Math.min(1, Math.max(0, py)));
  }

  function capture() {
    const v = video.current;
    const box = view.current?.getBoundingClientRect();
    if (!v || !box) return;
    const crop = frameCrop({ width: box.width, height: box.height }, { width: v.videoWidth, height: v.videoHeight });
    onCapture(v, crop);
  }

  return (
    <section className="camera">
      <div className="ask-line">
        <h2>Is this drug original?</h2>
        <p>Snap the pack and hear the answer in your language.</p>
      </div>
      <div className="viewfinder" ref={view} onPointerDown={focus}>
        <video ref={video} playsInline muted aria-label="Camera preview" className={mirrored ? 'mirrored' : undefined} />
        {!live && (
          <p className="viewfinder-note">
            {blocked ? 'The camera is off. Choose a photo of the pack instead.' : 'Starting the camera…'}
          </p>
        )}
        <div
          className="frame"
          aria-hidden="true"
          style={{
            inset: `${FRAME.top * 100}% ${FRAME.right * 100}% ${FRAME.bottom * 100}% ${FRAME.left * 100}%`,
          }}
        />
        {ring && <span key={ring.id} className="focus-ring" style={{ left: ring.x, top: ring.y }} aria-hidden="true" />}
        {lens?.canTorch && (
          <button
            type="button"
            className="torch"
            aria-pressed={torch}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setTorch(!torch);
              void lens.setTorch(!torch);
            }}
          >
            {torch ? 'Light on' : 'Light'}
          </button>
        )}
        <p className="hint">
          {live && `Fit the NAFDAC number in the frame${lens?.canFocus ? ', then tap it to focus' : ''}`}
        </p>
      </div>

      {lens?.zoom && zoom !== null && (
        <label className="zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={lens.zoom.min}
            max={Math.min(lens.zoom.max, lens.zoom.min * 4)}
            step={lens.zoom.step || 0.1}
            value={zoom}
            onChange={(e) => {
              const value = Number(e.target.value);
              setZoom(value);
              void lens.setZoom(value);
            }}
          />
        </label>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="shutter-row">
        <button type="button" className="link" onClick={() => picker.current?.click()}>
          Choose photo
        </button>
        <button type="button" className="shutter" aria-label="Check this pack" disabled={!live} onClick={capture} />
        <span className="shutter-spacer" />
      </div>

      <p className="small center">
        This app does not save your photo. It is sent once to Claude to read the label.
      </p>

      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onCapture(file);
          event.target.value = '';
        }}
      />
    </section>
  );
}
