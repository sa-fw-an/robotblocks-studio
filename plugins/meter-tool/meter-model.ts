/** A meter as the Meter tool holds it: beats in a bar, the beat value as 1 over `beatNote`, and the strong beats from 1. */
export type ToolMeter = { beats: number; beatNote: number; strongBeats: number[] };

// v3's limits on the meter tool's two boxes (meterwidget.js).
export const MOST_BEATS = 16;
export const LONGEST_BEAT_NOTE = 32;
const DEFAULT_BEATS = 4;
const DEFAULT_BEAT_NOTE = 4;

/** v3's strong beats for a new meter: 1 and 3 in 4/4, 1 and 4 in 6/8, else only 1 (meterwidget.js). */
function defaultStrongBeats(beats: number, beatNote: number): number[] {
  if (beats === 4 && beatNote === 4) return [1, 3];
  if (beats === 6 && beatNote === 8) return [1, 4];
  return [1];
}

function keepWhole(number: number, most: number): number {
  return Math.min(most, Math.max(1, Math.round(number)));
}

/** A new meter, kept to the limits, with its default strong beats. */
export function makeMeter(beats: number, beatNote: number): ToolMeter {
  const keptBeats = keepWhole(beats, MOST_BEATS);
  const keptNote = keepWhole(beatNote, LONGEST_BEAT_NOTE);
  return {
    beats: keptBeats,
    beatNote: keptNote,
    strongBeats: defaultStrongBeats(keptBeats, keptNote),
  };
}

/** Makes a beat strong, or weak again. */
export function toggleStrongBeat(meter: ToolMeter, beat: number): ToolMeter {
  const isStrong = meter.strongBeats.includes(beat);
  const strongBeats = isStrong
    ? meter.strongBeats.filter((strong) => strong !== beat)
    : [...meter.strongBeats, beat].toSorted((left, right) => left - right);
  return { ...meter, strongBeats };
}

/** Reads a note value slot, like `'1/8'` or `0.125`, as the bottom number of the meter: 8. */
export function readBeatNote(value: unknown): number {
  if (typeof value === 'number' && value > 0) return keepWhole(1 / value, LONGEST_BEAT_NOTE);
  if (typeof value !== 'string') return DEFAULT_BEAT_NOTE;
  const [top, bottom] = value.split('/').map(Number);
  const isFraction = top !== undefined && bottom !== undefined && top > 0 && bottom > 0;
  return isFraction ? keepWhole(bottom / top, LONGEST_BEAT_NOTE) : DEFAULT_BEAT_NOTE;
}

/** The meter a `set-meter` block holds, or 4/4 when there is none. */
export function readSetMeter(slots: Record<string, unknown> | undefined): ToolMeter {
  const beats = typeof slots?.beats === 'number' ? slots.beats : DEFAULT_BEATS;
  return makeMeter(beats, readBeatNote(slots?.value));
}
