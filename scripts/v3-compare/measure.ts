// Measures a recording of a program's sound: when each note starts, its pitch, length and loudness.

/** Mono samples from -1 to 1. */
export type Sound = { sampleRate: number; samples: Float32Array };

/** One note as heard. Times in milliseconds from the start of the recording, loudness in dB. */
export type NoteMeasure = {
  startMs: number;
  // The strongest partial, which is the note's pitch for most instruments.
  hz: number;
  lengthMs: number;
  rmsDecibels: number;
  peakDecibels: number;
  // From the start until the note first reaches 90% of its peak.
  attackMs: number;
};

export type SoundMeasure = {
  notes: NoteMeasure[];
  rmsDecibels: number;
  peakDecibels: number;
  // How long the last note takes to fade from 6 dB below its loudest to 40 dB below.
  releaseMs: number;
};

const FRAME_SIZE = 2048;
const PITCH_FRAME_SIZE = 8192;
const HOP_MS = 5;
// A spectral change counts as a new note when it is this share of the biggest change, or more.
const ONSET_SHARE = 0.2;
// Two notes are at least this far apart.
const ONSET_GAP_MS = 40;
// Loudness is read over the first part of each note, the same span in both apps.
const LOUDNESS_SPAN_MS = 250;
// The pitch is read a little after the start, past the attack's noise.
const PITCH_DELAY_MS = 30;
const LOWEST_HZ = 40;
const HIGHEST_HZ = 5000;
// A note's length ends when it falls this far below its loudest.
const LENGTH_DROP_DECIBELS = 20;
const SOUNDING_RANGE_DECIBELS = 40;
const RELEASE_TOP_DECIBELS = 6;
const RELEASE_BOTTOM_DECIBELS = 40;
const ATTACK_SHARE = 0.9;
const BRINGS_SOUND_MS = 30;
const QUIETER_DECIBELS = 3;
const RISE_SPAN_MS = 2;
const SILENT = 1e-9;
const MS_PER_SECOND = 1000;

function toDecibels(level: number): number {
  return 20 * Math.log10(Math.max(level, SILENT));
}

function samplesIn(sound: Sound, milliseconds: number): number {
  return Math.round((milliseconds / MS_PER_SECOND) * sound.sampleRate);
}

function toMs(sound: Sound, sampleIndex: number): number {
  return (sampleIndex / sound.sampleRate) * MS_PER_SECOND;
}

// Numbers with a real and an imaginary part, kept as two lists, as the FFT works on them.
type Complex = { real: Float64Array; imaginary: Float64Array };

function swap(list: Float64Array, first: number, second: number): void {
  [list[first], list[second]] = [list[second] ?? 0, list[first] ?? 0];
}

// Puts each value at the index with its bits reversed, the order the FFT below needs.
function reverseBitOrder({ real, imaginary }: Complex): void {
  const size = real.length;
  for (let index = 1, reversed = 0; index < size; index += 1) {
    let bit = size >> 1;
    for (; reversed & bit; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    if (index >= reversed) continue;
    swap(real, index, reversed);
    swap(imaginary, index, reversed);
  }
}

function butterfly({ real, imaginary }: Complex, top: number, half: number, angle: number): void {
  const bottom = top + half;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [topReal, topImaginary] = [real[top] ?? 0, imaginary[top] ?? 0];
  const [bottomReal, bottomImaginary] = [real[bottom] ?? 0, imaginary[bottom] ?? 0];
  const turnedReal = bottomReal * cos - bottomImaginary * sin;
  const turnedImaginary = bottomReal * sin + bottomImaginary * cos;
  real[bottom] = topReal - turnedReal;
  imaginary[bottom] = topImaginary - turnedImaginary;
  real[top] = topReal + turnedReal;
  imaginary[top] = topImaginary + turnedImaginary;
}

// The classic radix-2 Cooley-Tukey FFT, in place. The length is a power of 2.
function fft(values: Complex): void {
  const size = values.real.length;
  reverseBitOrder(values);
  for (let span = 2; span <= size; span *= 2) {
    const angle = (-2 * Math.PI) / span;
    for (let start = 0; start < size; start += span) {
      for (let offset = 0; offset < span / 2; offset += 1) {
        butterfly(values, start + offset, span / 2, angle * offset);
      }
    }
  }
}

/** The size of each frequency in `size` samples from `start`, through a Hann window. */
function spectrumAt(sound: Sound, start: number, size: number): Float64Array {
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  for (let index = 0; index < size; index += 1) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size);
    real[index] = (sound.samples[start + index] ?? 0) * window;
  }
  fft({ real, imaginary });
  return real.slice(0, size / 2).map((value, bin) => Math.hypot(value, imaginary[bin] ?? 0));
}

// How much new sound each frame brings: the rise of every frequency since the frame before.
function spectralRise(sound: Sound, hop: number): number[] {
  const rises: number[] = [0];
  let before = spectrumAt(sound, 0, FRAME_SIZE).map((size) => Math.log1p(size));
  for (let start = hop; start + FRAME_SIZE <= sound.samples.length; start += hop) {
    const now = spectrumAt(sound, start, FRAME_SIZE).map((size) => Math.log1p(size));
    rises.push(now.reduce((sum, size, bin) => sum + Math.max(0, size - (before[bin] ?? 0)), 0));
    before = now;
  }
  return rises;
}

function isLocalPeak(values: number[], index: number, reach: number): boolean {
  const value = values[index] ?? 0;
  const around = values.slice(Math.max(0, index - reach), index + reach + 1);
  return around.every((other) => other <= value);
}

// Where the sound's level rises fastest near `center`: the note's start.
function sharpestRise(levels: Float32Array, center: number, reach: number, span: number): number {
  let best = center;
  let bestRise = -Infinity;
  for (let index = Math.max(span, center - reach); index < center + reach; index += 1) {
    const rise = (levels[index + span] ?? 0) - (levels[index - span] ?? 0);
    if (rise > bestRise) [best, bestRise] = [index, rise];
  }
  return Math.max(0, best - span);
}

// The loudest sample in each millisecond.
function peakPerMs(sound: Sound): Float32Array {
  const size = samplesIn(sound, 1);
  const levels = new Float32Array(Math.ceil(sound.samples.length / size));
  sound.samples.forEach((sample, index) => {
    const ms = Math.floor(index / size);
    levels[ms] = Math.max(levels[ms] ?? 0, Math.abs(sample));
  });
  return levels;
}

type Candidate = { start: number; rise: number };

// Every place the spectrum changes most within 40 ms, where the sound goes on: a possible note start.
function findCandidates(sound: Sound): Candidate[] {
  const hop = samplesIn(sound, HOP_MS);
  const rises = spectralRise(sound, hop);
  const reach = Math.round(ONSET_GAP_MS / HOP_MS);
  const levels = peakPerMs(sound);
  const msPerSample = MS_PER_SECOND / sound.sampleRate;
  return rises.flatMap((rise, frame) => {
    if (rise === 0 || !isLocalPeak(rises, frame, reach)) return [];
    const centerMs = Math.round((frame * hop + FRAME_SIZE / 2) * msPerSample);
    const start = samplesIn(sound, sharpestRise(levels, centerMs, ONSET_GAP_MS / 2, RISE_SPAN_MS));
    return bringsSound(sound, start) ? [{ start, rise }] : [];
  });
}

/** The sample index where each note starts. With `noteCount`, the biggest changes that many times. */
function findStarts(sound: Sound, noteCount?: number): number[] {
  const candidates = findCandidates(sound);
  const biggest = Math.max(...candidates.map((candidate) => candidate.rise));
  const chosen =
    noteCount === undefined
      ? candidates.filter((candidate) => candidate.rise >= biggest * ONSET_SHARE)
      : candidates.toSorted((first, second) => second.rise - first.rise).slice(0, noteCount);
  return chosen.map((candidate) => candidate.start).toSorted((first, second) => first - second);
}

// A new note makes the sound louder, or about as loud. A sound cut short changes the spectrum too, but goes quiet.
function bringsSound(sound: Sound, start: number): boolean {
  const span = samplesIn(sound, BRINGS_SOUND_MS);
  const before = rms(sound.samples.subarray(Math.max(0, start - span), start));
  const after = rms(sound.samples.subarray(start, start + span));
  return toDecibels(after) > toDecibels(before) - QUIETER_DECIBELS;
}

// A parabola through a peak bin and its neighbours finds the frequency between bins.
function peakBetweenBins(spectrum: Float64Array, bin: number): number {
  const left = Math.log(spectrum[bin - 1] ?? SILENT);
  const middle = Math.log(spectrum[bin] ?? SILENT);
  const right = Math.log(spectrum[bin + 1] ?? SILENT);
  const shift = (0.5 * (left - right)) / (left - 2 * middle + right);
  return bin + (Number.isFinite(shift) ? shift : 0);
}

/** The frequency of the strongest partial in `size` samples from `start`. */
function strongestHz(sound: Sound, start: number, size: number): number {
  const spectrum = spectrumAt(sound, start, size);
  const hzPerBin = sound.sampleRate / size;
  let best = Math.ceil(LOWEST_HZ / hzPerBin);
  for (let bin = best; bin < HIGHEST_HZ / hzPerBin; bin += 1) {
    if ((spectrum[bin] ?? 0) > (spectrum[best] ?? 0)) best = bin;
  }
  return peakBetweenBins(spectrum, best) * hzPerBin;
}

function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

function peak(samples: Float32Array): number {
  return samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
}

// The level of every 5 ms of sound.
function rmsPerHop(sound: Sound): number[] {
  const hop = samplesIn(sound, HOP_MS);
  const levels: number[] = [];
  for (let start = 0; start < sound.samples.length; start += hop) {
    levels.push(rms(sound.samples.subarray(start, start + hop)));
  }
  return levels;
}

function measureNote(sound: Sound, levels: number[], start: number, end: number): NoteMeasure {
  const note = sound.samples.subarray(start, end);
  const notePeak = peak(note);
  const hop = samplesIn(sound, HOP_MS);
  const hops = levels.slice(Math.floor(start / hop), Math.ceil(end / hop));
  const loudestHop = Math.max(...hops);
  const lastLoud = hops.findLastIndex(
    (level) => toDecibels(level) > toDecibels(loudestHop) - LENGTH_DROP_DECIBELS,
  );
  const reachesPeak = note.findIndex((sample) => Math.abs(sample) >= notePeak * ATTACK_SHARE);
  return {
    startMs: toMs(sound, start),
    hz: strongestHz(sound, start + samplesIn(sound, PITCH_DELAY_MS), PITCH_FRAME_SIZE),
    lengthMs: (lastLoud + 1) * HOP_MS,
    rmsDecibels: toDecibels(rms(note.subarray(0, samplesIn(sound, LOUDNESS_SPAN_MS)))),
    peakDecibels: toDecibels(notePeak),
    attackMs: toMs(sound, Math.max(0, reachesPeak)),
  };
}

// From 6 dB below the last note's loudest moment to 40 dB below it.
function measureRelease(levels: number[], lastStart: number, hop: number): number {
  const after = levels.slice(Math.floor(lastStart / hop)).map(toDecibels);
  const loudest = Math.max(...after);
  const top = after.findLastIndex((level) => level > loudest - RELEASE_TOP_DECIBELS);
  const bottom = after.findIndex(
    (level, index) => index > top && level < loudest - RELEASE_BOTTOM_DECIBELS,
  );
  return bottom < 0 ? NaN : (bottom - top) * HOP_MS;
}

function measureWhole(
  sound: Sound,
  levels: number[],
): { rmsDecibels: number; peakDecibels: number } {
  const loudest = toDecibels(Math.max(...levels));
  const sounding = levels.filter((level) => toDecibels(level) > loudest - SOUNDING_RANGE_DECIBELS);
  const meanPower =
    sounding.reduce((sum, level) => sum + level * level, 0) / Math.max(1, sounding.length);
  return {
    rmsDecibels: toDecibels(Math.sqrt(meanPower)),
    peakDecibels: toDecibels(peak(sound.samples)),
  };
}

/** Every note in the sound, and the sound's overall level and release. Give `noteCount` when it is known. */
export function measureSound(sound: Sound, noteCount?: number): SoundMeasure {
  const starts = findStarts(sound, noteCount);
  const levels = rmsPerHop(sound);
  const notes = starts.map((start, index) =>
    measureNote(sound, levels, start, starts[index + 1] ?? sound.samples.length),
  );
  const releaseMs = measureRelease(levels, starts.at(-1) ?? 0, samplesIn(sound, HOP_MS));
  return { notes, ...measureWhole(sound, levels), releaseMs };
}
