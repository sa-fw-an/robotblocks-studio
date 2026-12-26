import type { Page } from '@playwright/test';

/** How loud the page's output was: its loudest moment, and its usual level above 200 Hz while sounding, in dB. */
export type Loudness = { allDecibels: number; highDecibels: number };

// The output's level in one moment: everything, and only above 200 Hz.
type Moment = { allDecibels: number; highDecibels: number };

// Small laptop and phone speakers play almost nothing below about 200 Hz.
const SMALL_SPEAKER_LOWEST_HZ = 200;
const MOMENT_MS = 20;
/** Quieter than this, the output is silent. */
export const SILENCE_DECIBELS = -80;
// A moment counts as sounding when it is within this of the loudest one.
const SOUNDING_RANGE_DECIBELS = 20;

// Runs in the page before the app: every node wired to the speakers is also wired to an analyser.
function tapInPage(): void {
  const analysers: AnalyserNode[] = [];
  Reflect.set(window, 'rbsAnalysers', analysers);
  const nativeConnect: unknown = Reflect.get(AudioNode.prototype, 'connect');
  if (typeof nativeConnect !== 'function') return;
  function analyserFor(context: BaseAudioContext): AnalyserNode {
    const known = analysers.find((analyser) => analyser.context === context);
    if (known !== undefined) return known;
    const analyser = new AnalyserNode(context, { fftSize: 4096, smoothingTimeConstant: 0 });
    analysers.push(analyser);
    return analyser;
  }
  // Set with Reflect, as `connect` has more than one form and this stand-in takes them all.
  Reflect.set(AudioNode.prototype, 'connect', function (this: AudioNode, ...rest: unknown[]) {
    if (rest[0] instanceof AudioDestinationNode) {
      Reflect.apply(nativeConnect, this, [analyserFor(this.context)]);
    }
    const connected: unknown = Reflect.apply(nativeConnect, this, rest);
    return connected;
  });
}

/** From the next page load on, every sound that reaches the speakers can be measured. */
export async function tapSoundOutput(page: Page): Promise<void> {
  await page.addInitScript(tapInPage);
}

type Recording = { milliseconds: number; lowestHz: number; momentMs: number; silence: number };

// Runs in the page: the output's level every 20 ms, read from its spectrum, for `milliseconds` or until a sound is over.
function recordInPage(recording: Recording): Promise<Moment[]> {
  const { milliseconds, lowestHz, momentMs, silence } = recording;
  const analysers: unknown = Reflect.get(window, 'rbsAnalysers');
  const analyser: unknown = Array.isArray(analysers) ? analysers[0] : undefined;
  if (!(analyser instanceof AnalyserNode)) return Promise.resolve([]);
  const spectrum = new Float32Array(analyser.frequencyBinCount);
  const hzPerBin = analyser.context.sampleRate / analyser.fftSize;
  const moments: Moment[] = [];
  const isSilent = (moment: Moment | undefined) => (moment?.allDecibels ?? silence) <= silence;
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      analyser.getFloatFrequencyData(spectrum);
      const powers = [...spectrum].map((decibels) => 10 ** (decibels / 10));
      const high = powers.filter((_power, bin) => bin * hzPerBin >= lowestHz);
      const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
      moments.push({
        allDecibels: 10 * Math.log10(sum(powers)),
        highDecibels: 10 * Math.log10(sum(high)),
      });
      const isSoundOver = isSilent(moments.at(-1)) && !moments.every(isSilent);
      if (!isSoundOver && moments.length * momentMs < milliseconds) return;
      clearInterval(timer);
      resolve(moments);
    }, momentMs);
  });
}

// The middle value, so a click as a sound starts or stops doesn't count as being heard.
function middle(values: number[]): number {
  const sorted = values.toSorted((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)] ?? -Infinity;
}

/** How loud the page's output is over the next `milliseconds`, or until a sound in them is over. */
export async function listen(page: Page, milliseconds: number): Promise<Loudness> {
  const moments = await page.evaluate(recordInPage, {
    milliseconds,
    lowestHz: SMALL_SPEAKER_LOWEST_HZ,
    momentMs: MOMENT_MS,
    silence: SILENCE_DECIBELS,
  });
  const allDecibels = Math.max(...moments.map((moment) => moment.allDecibels));
  const sounding = moments.filter(
    (moment) => moment.allDecibels > allDecibels - SOUNDING_RANGE_DECIBELS,
  );
  return { allDecibels, highDecibels: middle(sounding.map((moment) => moment.highDecibels)) };
}
