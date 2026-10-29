import type { Page } from '@playwright/test';
import type { Sound } from './measure.ts';

// One audio context's recording: 128-sample blocks by the frame each starts at.
type Tap = { input: GainNode; chunks: Map<number, Float32Array>; sampleRate: number };
// What the page keeps on `window.v3CompareTaps`.
type Taps = { all: Tap[]; isRecording: boolean };
type Recorded = { base64: string; sampleRate: number };

// The recorder, an audio worklet, so a busy page never drops a sample. It posts each block of
// 128 samples, mixed to mono, with the frame it starts at.
const RECORDER_CODE = `registerProcessor('v3-compare-tap', class extends AudioWorkletProcessor {
  process(inputs) {
    const channels = inputs[0] ?? [];
    const mono = new Float32Array(128);
    for (const channel of channels) for (let i = 0; i < 128; i += 1) mono[i] += channel[i] / channels.length;
    this.port.postMessage({ frame: currentFrame, mono }, [mono.buffer]);
    return true;
  }
});`;

// Runs in the page before the app: every node wired to the speakers is also wired to a recorder.
function tapInPage(recorderCode: string): void {
  const taps: Taps = { all: [], isRecording: false };
  Reflect.set(window, 'v3CompareTaps', taps);
  const nativeConnect: unknown = Reflect.get(AudioNode.prototype, 'connect');
  if (typeof nativeConnect !== 'function') return;
  const connect = (from: AudioNode, to: AudioNode): void => {
    Reflect.apply(nativeConnect, from, [to]);
  };
  const recorderUrl = URL.createObjectURL(new Blob([recorderCode], { type: 'text/javascript' }));
  async function startRecorder(context: AudioContext, tap: Tap): Promise<void> {
    await context.audioWorklet.addModule(recorderUrl);
    const options = { channelCount: 2, channelCountMode: 'explicit' } as const;
    const recorder = new AudioWorkletNode(context, 'v3-compare-tap', options);
    recorder.port.onmessage = (event: MessageEvent<{ frame: number; mono: Float32Array }>) => {
      if (taps.isRecording) tap.chunks.set(event.data.frame, event.data.mono);
    };
    connect(tap.input, recorder);
    connect(recorder, context.destination);
  }
  const contexts = new Map<BaseAudioContext, Tap>();
  function tapFor(context: AudioContext): Tap {
    const known = contexts.get(context);
    if (known !== undefined) return known;
    const tap = { input: new GainNode(context), chunks: new Map(), sampleRate: context.sampleRate };
    contexts.set(context, tap);
    taps.all.push(tap);
    void startRecorder(context, tap);
    return tap;
  }
  // Set with Reflect, as `connect` has more than one form and this stand-in takes them all.
  Reflect.set(AudioNode.prototype, 'connect', function (this: AudioNode, ...rest: unknown[]) {
    const isSpeakers = rest[0] instanceof AudioDestinationNode;
    if (isSpeakers && this.context instanceof AudioContext) {
      connect(this, tapFor(this.context).input);
    }
    const connected: unknown = Reflect.apply(nativeConnect, this, rest);
    return connected;
  });
}

// Runs in the page before the app: the limiter's compressor is made to pass sound unchanged.
function bypassLimiterInPage(): void {
  const nativeCreate: unknown = Reflect.get(BaseAudioContext.prototype, 'createDynamicsCompressor');
  if (typeof nativeCreate !== 'function') return;
  Reflect.set(BaseAudioContext.prototype, 'createDynamicsCompressor', function (this: unknown) {
    const compressor: unknown = Reflect.apply(nativeCreate, this, []);
    if (!(compressor instanceof DynamicsCompressorNode)) return compressor;
    // Tone sets the limiter's own values right after making it, so these are set just after.
    setTimeout(() => {
      compressor.ratio.value = 1;
      compressor.knee.value = 0;
      compressor.threshold.value = 0;
    });
    return compressor;
  });
}

/** From the next page load on, what reaches the speakers can be recorded. */
export async function tapSpeakers(page: Page, isLimiterBypassed: boolean): Promise<void> {
  await page.addInitScript(tapInPage, RECORDER_CODE);
  if (isLimiterBypassed) await page.addInitScript(bypassLimiterInPage);
}

function tapsInPage(): Taps {
  // Made by tapInPage above, so it has this shape.
  return Reflect.get(window, 'v3CompareTaps') as Taps;
}

export async function startRecording(page: Page): Promise<void> {
  await page.evaluate(`(${tapsInPage.toString()})().all.forEach((tap) => tap.chunks.clear())`);
  await page.evaluate(`(${tapsInPage.toString()})().isRecording = true`);
}

// Runs in the page: the loudest context's recording, as base64 text of its 32-bit samples.
function stopInPage(taps: Taps): Recorded {
  taps.isRecording = false;
  const energyOf = (tap: Tap) =>
    [...tap.chunks.values()]
      .flatMap((chunk) => [...chunk])
      .reduce((sum, value) => sum + value * value, 0);
  const tap = taps.all.toSorted((first, second) => energyOf(second) - energyOf(first))[0];
  if (tap === undefined) return { base64: '', sampleRate: 0 };
  const frames = [...tap.chunks.keys()].toSorted((first, second) => first - second);
  const firstFrame = frames[0] ?? 0;
  const samples = new Float32Array((frames.at(-1) ?? 0) - firstFrame + 128);
  for (const [frame, chunk] of tap.chunks) samples.set(chunk, frame - firstFrame);
  let text = '';
  for (const byte of new Uint8Array(samples.buffer)) text += String.fromCharCode(byte);
  return { base64: btoa(text), sampleRate: tap.sampleRate };
}

/** Stops recording and gives back what reached the speakers since `startRecording`. */
export async function stopRecording(page: Page): Promise<Sound> {
  const recorded = await page.evaluate<Recorded>(
    `(${stopInPage.toString()})((${tapsInPage.toString()})())`,
  );
  // Copied, as a Float32Array must start on a multiple of 4 bytes.
  const bytes = new Uint8Array(Buffer.from(recorded.base64, 'base64'));
  return { sampleRate: recorded.sampleRate, samples: new Float32Array(bytes.buffer) };
}
