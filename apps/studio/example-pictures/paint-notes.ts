import type { Booking } from '@rbs/plugin-api';
import lightTheme from '../../../base/app/src/themes/light.json' with { type: 'json' };
import type { SoundBookings } from '../../../plugins/sound/services';

const SHOWN_SECONDS = 8;
const MARGIN = 28;
const GAP = 3;
const SHORTEST_BAR = 5;
const THINNEST_BAR = 9;
const TALLEST_ROW = 20;
const CORNER = 4;
const SEMITONES = 12;
const { softBlocks } = lightTheme;
// Each voice gets the next colour, so a round or a chord shows its parts.
const VOICE_COLORS = [
  softBlocks['music.pitch'],
  softBlocks['music.tone'],
  softBlocks['music.rhythm'],
  softBlocks['turtle.graphics'],
  softBlocks['logic.number'],
].map((color) => color.stroke);

type PictureCanvas = {
  context: OffscreenCanvasRenderingContext2D;
  width: number;
  height: number;
};
// `row` counts semitones up. `at` and `length` are in seconds.
type Bar = { at: number; length: number; row: number; voice: string };

// The sound plugin books these, and its type says what each one holds.
function bookedSounds<Name extends keyof SoundBookings>(
  bookings: readonly Booking[],
  name: Name,
): SoundBookings[Name][] {
  return bookings
    .filter((booking) => booking.name === name)
    .map((booking) => booking.data as SoundBookings[Name]);
}

/** Whether a run played any note or drum. */
export function hasNotes(bookings: readonly Booking[]): boolean {
  return bookings.some(({ name }) => name === 'sound.note' || name === 'sound.hit');
}

function noteBars(bookings: readonly Booking[]): Bar[] {
  return bookedSounds(bookings, 'sound.note').map(({ at, length, hz, channel }) => ({
    at,
    length,
    row: Math.round(SEMITONES * Math.log2(hz)),
    voice: channel,
  }));
}

// Drums have no pitch, so each kind gets a row of its own under the lowest note.
function drumBars(bookings: readonly Booking[], lowestRow: number): Bar[] {
  const hits = bookedSounds(bookings, 'sound.hit');
  const kinds = [...new Set(hits.map(({ instrument }) => instrument))];
  return hits.map(({ at, length, instrument }) => ({
    at,
    length,
    row: lowestRow - 2 * (kinds.indexOf(instrument) + 1),
    voice: instrument,
  }));
}

function lowestRowOf(bars: readonly Bar[]): number {
  return bars.reduce((lowest, { row }) => Math.min(lowest, row), Infinity);
}

// The first seconds, counted from the first sound.
function readBars(bookings: readonly Booking[]): Bar[] {
  const notes = noteBars(bookings);
  const lowestNote = notes.length === 0 ? 0 : lowestRowOf(notes);
  const bars = [...notes, ...drumBars(bookings, lowestNote)];
  const start = bars.reduce((first, { at }) => Math.min(first, at), Infinity);
  return bars
    .filter(({ at }) => at - start < SHOWN_SECONDS)
    .map((bar) => ({ ...bar, at: bar.at - start }));
}

/** Paints the first seconds of a tune as bars: time goes right, and higher notes sit higher. */
export function paintNotes(canvas: PictureCanvas, bookings: readonly Booking[]): void {
  const { context, width, height } = canvas;
  const bars = readBars(bookings);
  const lowest = lowestRowOf(bars);
  const highest = bars.reduce((most, { row }) => Math.max(most, row), lowest);
  const rowHeight = Math.min(TALLEST_ROW, (height - 2 * MARGIN) / (highest - lowest + 1));
  const top = (height - (highest - lowest + 1) * rowHeight) / 2;
  const end = bars.reduce((latest, { at, length }) => Math.max(latest, at + length), 0);
  const seconds = Math.min(SHOWN_SECONDS, end);
  const secondWidth = (width - 2 * MARGIN) / seconds;
  const voices = [...new Set(bars.map(({ voice }) => voice))];
  context.fillStyle = lightTheme.ui.panel;
  context.fillRect(0, 0, width, height);
  for (const { at, length, row, voice } of bars) {
    const barWidth = Math.max(SHORTEST_BAR, Math.min(length, seconds - at) * secondWidth - GAP);
    const barHeight = Math.max(THINNEST_BAR, rowHeight - 1);
    const barTop = top + (highest - row) * rowHeight;
    context.fillStyle = VOICE_COLORS[voices.indexOf(voice) % VOICE_COLORS.length] ?? '';
    context.beginPath();
    context.roundRect(MARGIN + at * secondWidth, barTop, barWidth, barHeight, CORNER);
    context.fill();
  }
}
