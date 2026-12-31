import type { SoundPitchService } from './services';

// The YIN pitch finder, the usual way to find the pitch of a played note.
// 2048 samples is about 43 ms at 48 kHz, long enough for a few waves of a low note.
const WINDOW = 2048;
const WINDOW_RATE = 48_000;
// The first lag whose normalised difference dips below this is the period.
const THRESHOLD = 0.1;
// For a voice in a noisy room: a wave this unlike itself still counts, when it is the best there is.
const ROUGHEST = 0.35;
// Dips up to this many times the lowest one are about as low. The first is the period: later ones are its doubles.
const ABOUT_AS_LOW = 1.8;
// Files decode at this rate, so every sound is measured the same way.
const DECODE_RATE = 44100;

/** How many samples a pitch is found in: a power of two, as the browser's analyser needs, that lasts long enough for a low note. */
export function pitchWindow(sampleRate: number): number {
  let window = WINDOW;
  for (let rate = WINDOW_RATE; rate < sampleRate; rate *= 2) window *= 2;
  return window;
}

// The loudest stretch of the sound, where its pitch is clearest. Undefined if it is too short.
function loudestWindow(samples: Float32Array, length: number): Float32Array | undefined {
  let loudest: Float32Array | undefined;
  let loudestPower = -1;
  for (let start = 0; start + length <= samples.length; start += length) {
    const window = samples.subarray(start, start + length);
    const power = window.reduce((sum, sample) => sum + sample * sample, 0);
    if (power > loudestPower) {
      loudest = window;
      loudestPower = power;
    }
  }
  return loudest;
}

// How different the first half of the window is from itself moved on by each lag.
function differences(window: Float32Array): Float64Array {
  const half = window.length / 2;
  const result = new Float64Array(half);
  for (let lag = 1; lag < half; lag += 1) {
    let sum = 0;
    for (let index = 0; index < half; index += 1) {
      const step = (window[index] ?? 0) - (window[index + lag] ?? 0);
      sum += step * step;
    }
    result[lag] = sum;
  }
  return result;
}

// Each difference over the mean of those before it, so a dip means the wave repeats at that lag.
function normalise(diffs: Float64Array): Float64Array {
  const result = new Float64Array(diffs.length).fill(1);
  let runningSum = 0;
  for (let lag = 1; lag < diffs.length; lag += 1) {
    const diff = diffs[lag] ?? 0;
    runningSum += diff;
    if (runningSum > 0) result[lag] = (diff * lag) / runningSum;
  }
  return result;
}

// The bottom of the parabola through the dip and its two neighbours, for a pitch between whole lags.
function refine(values: Float64Array, lag: number): number {
  const before = values[lag - 1] ?? 0;
  const at = values[lag] ?? 0;
  const after = values[lag + 1];
  if (after === undefined) return lag;
  const bend = before - 2 * at + after;
  return bend === 0 ? lag : lag + (before - after) / (2 * bend);
}

function findPeriod(values: Float64Array): number | undefined {
  for (let lag = 2; lag < values.length; lag += 1) {
    if ((values[lag] ?? 1) >= THRESHOLD) continue;
    let bottom = lag;
    while ((values[bottom + 1] ?? 1) < (values[bottom] ?? 1)) bottom += 1;
    return refine(values, bottom);
  }
  return undefined;
}

/** The main pitch of a sound in hertz, or undefined when it has none, like silence or noise. */
export function findPitch(samples: Float32Array, sampleRate: number): number | undefined {
  const window = loudestWindow(samples, pitchWindow(sampleRate));
  if (window === undefined) return undefined;
  const period = findPeriod(normalise(differences(window)));
  return period === undefined ? undefined : sampleRate / period;
}

/** The pitch of a voice in one short window in hertz, found through some noise too. Undefined when there is none. */
export function findVoicePitch(window: Float32Array, sampleRate: number): number | undefined {
  const values = normalise(differences(window));
  const lowest = values.reduce((least, value) => Math.min(least, value));
  if (lowest > ROUGHEST) return undefined;
  const low = Math.max(THRESHOLD, lowest * ABOUT_AS_LOW);
  const start = values.findIndex((value, lag) => lag >= 2 && value < low);
  if (start < 0) return undefined;
  // Noise makes a dip bumpy, so its bottom is the lowest place in all of it, not the first one.
  let bottom = start;
  for (let lag = start; (values[lag] ?? 1) < low; lag += 1) {
    if ((values[lag] ?? 1) < (values[bottom] ?? 1)) bottom = lag;
  }
  return sampleRate / refine(values, bottom);
}

/** The `sound.pitch` service: decodes a sound file in the browser and finds its pitch. */
export const soundPitchService: SoundPitchService = {
  async findPitch(bytes) {
    const context = new OfflineAudioContext(1, 1, DECODE_RATE);
    // decodeAudioData takes the buffer over, so it gets a copy.
    const sound = await context.decodeAudioData(bytes.slice().buffer);
    return findPitch(sound.getChannelData(0), sound.sampleRate);
  },
};
