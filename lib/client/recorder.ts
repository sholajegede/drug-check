import { downsample, encodeWav } from './wav';

const TARGET_RATE = 16_000;
const MAX_SECONDS = 45;
const SPEECH_LEVEL = 0.02;
const END_SILENCE_SECONDS = 1.6;
const NO_SPEECH_SECONDS = 8;
const MIN_SPEECH_SECONDS = 0.5;

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor('tap', Tap);
`;

/**
 * Records the microphone as WAV. Browsers record WebM or MP4 by default, which Plotweaver's
 * transcription does not take, so this taps raw samples and writes the WAV itself.
 */
export class Recorder {
  #stream: MediaStream | null = null;
  #context: AudioContext | null = null;
  #node: AudioWorkletNode | null = null;
  #source: MediaStreamAudioSourceNode | null = null;
  #chunks: Float32Array[] = [];
  #length = 0;

  /**
   * Starts recording. `onDone` fires once the person stops talking, says nothing for a while,
   * or reaches the time limit, so nobody has to hold or find a button to finish.
   */
  async start(onDone: () => void): Promise<void> {
    if (!this.#context) {
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      this.#context = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
      await this.#context.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      this.#source = this.#context.createMediaStreamSource(this.#stream);
    }
    await this.#context.resume();
    this.#chunks = [];
    this.#length = 0;
    const rate = this.#context.sampleRate;
    const limit = rate * MAX_SECONDS;
    let spoken = 0;
    let quiet = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };
    this.#node = new AudioWorkletNode(this.#context, 'tap');
    this.#node.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (done) return;
      const chunk = event.data;
      this.#chunks.push(chunk);
      this.#length += chunk.length;

      let sum = 0;
      for (let i = 0; i < chunk.length; i++) sum += chunk[i]! * chunk[i]!;
      const loud = Math.sqrt(sum / chunk.length) > SPEECH_LEVEL;
      if (loud) {
        spoken += chunk.length;
        quiet = 0;
      } else {
        quiet += chunk.length;
      }
      const silentFor = quiet / rate;
      const heard = spoken / rate >= MIN_SPEECH_SECONDS;
      if (
        this.#length >= limit ||
        (heard && silentFor >= END_SILENCE_SECONDS) ||
        (!heard && this.#length / rate >= NO_SPEECH_SECONDS)
      ) {
        finish();
      }
    };
    this.#source!.connect(this.#node);
  }

  /** Stops and returns the recording, or null if it was too short to hold a question. */
  stop(): { wav: Uint8Array; seconds: number } | null {
    if (!this.#context || !this.#node) return null;
    this.#source?.disconnect(this.#node);
    this.#node.port.onmessage = null;
    this.#node = null;

    const rate = this.#context.sampleRate;
    const seconds = this.#length / rate;
    if (seconds < 0.5) return null;
    const samples = new Float32Array(this.#length);
    let offset = 0;
    for (const chunk of this.#chunks) {
      samples.set(chunk, offset);
      offset += chunk.length;
    }
    this.#chunks = [];
    return { wav: encodeWav(downsample(samples, rate, TARGET_RATE), TARGET_RATE), seconds };
  }

  close(): void {
    this.#stream?.getTracks().forEach((track) => track.stop());
    void this.#context?.close();
    this.#stream = null;
    this.#context = null;
    this.#source = null;
  }
}
