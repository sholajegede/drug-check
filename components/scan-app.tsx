'use client';

import { useEffect, useState } from 'react';
import { scan } from '@/lib/client/api';
import { type Crop, toJpeg } from '@/lib/client/image';
import type { ScanResult } from '@/lib/types';
import { Camera } from './camera';
import { Checking } from './checking';
import { Result } from './result';

type State =
  | { step: 'camera'; error?: string }
  | { step: 'checking'; photo: string; jpeg: Blob }
  | { step: 'result'; photo: string; jpeg: Blob; result: ScanResult };

export function ScanApp() {
  const [state, setState] = useState<State>({ step: 'camera' });
  const photo = state.step === 'camera' ? null : state.photo;

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  async function check(source: HTMLVideoElement | Blob, crop?: Crop) {
    let jpeg: Blob;
    try {
      jpeg = await toJpeg(source, crop);
    } catch {
      setState({ step: 'camera', error: 'That photo could not be opened. Try another.' });
      return;
    }
    await send(jpeg, URL.createObjectURL(jpeg));
  }

  async function send(jpeg: Blob, preview: string) {
    setState({ step: 'checking', photo: preview, jpeg });
    try {
      const result = await scan(jpeg);
      setState({ step: 'result', photo: preview, jpeg, result });
    } catch (error) {
      setState({ step: 'camera', error: (error as Error).message });
    }
  }

  return (
    <main className="app">
      <header className="bar">
        <h1 className="brand">
          Drug <mark>Check</mark>
        </h1>
        <span className="pill">5 languages</span>
      </header>

      {state.step === 'camera' && <Camera onCapture={check} error={state.error} />}
      {state.step === 'checking' && <Checking photo={state.photo} />}
      {state.step === 'result' && (
        <Result
          photo={state.photo}
          result={state.result}
          onRetry={() => void send(state.jpeg, state.photo)}
          onRescan={() => setState({ step: 'camera' })}
        />
      )}

      <footer className="foot">
        Voices, translation and speech recognition by Plotweaver. Pack reading by Claude. Records
        from the NAFDAC Greenbook. This is a demo, not medical advice.
      </footer>
    </main>
  );
}
