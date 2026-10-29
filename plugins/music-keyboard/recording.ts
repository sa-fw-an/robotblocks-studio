import type { NewBlock } from '../tools/services';
import { keyPitch } from './key-layout';
import type { ToolKey } from './tool-keys';

/** One key press as played: its key, and when it started and ended, in page milliseconds. */
export type Press = { key: ToolKey; start: number; end: number };

/** A recorded note, ready to write: its keys (none for a rest) and its length in sixteenth notes. */
export type RecordedNote = { keys: ToolKey[]; sixteenths: number };

// Keys pressed within this of each other are one chord (v3 musickeyboard.js, 100 ms buckets).
const CHORD_MILLISECONDS = 100;
const MILLISECONDS_PER_MINUTE = 60_000;
// Lengths round to the nearest sixteenth note, the shortest, as v3 does outside beginner mode.
const SIXTEENTHS_PER_BEAT = 4;

/** How many sixteenth notes long a time is at this tempo (beats a minute, a beat being a quarter note). */
export function sixteenthsOf(milliseconds: number, bpm: number): number {
  return Math.round((milliseconds * bpm * SIXTEENTHS_PER_BEAT) / MILLISECONDS_PER_MINUTE);
}

function groupChords(presses: readonly Press[]): Press[][] {
  const chords: Press[][] = [];
  for (const press of presses.toSorted((left, right) => left.start - right.start)) {
    const chord = chords.at(-1);
    const first = chord?.[0];
    const isInChord = first !== undefined && press.start - first.start < CHORD_MILLISECONDS;
    if (chord !== undefined && isInChord) chord.push(press);
    else chords.push([press]);
  }
  return chords;
}

/** The notes the presses make: chords of keys pressed together, and rests for the gaps between, each at least a sixteenth. */
export function recordNotes(presses: readonly Press[], bpm: number): RecordedNote[] {
  const notes: RecordedNote[] = [];
  let lastEnd: number | undefined;
  for (const chord of groupChords(presses)) {
    const start = chord[0]?.start ?? 0;
    const end = Math.max(...chord.map((press) => press.end));
    const gap = lastEnd === undefined ? 0 : sixteenthsOf(start - lastEnd, bpm);
    if (gap > 0) notes.push({ keys: [], sixteenths: gap });
    notes.push({
      keys: chord.map((press) => press.key),
      sixteenths: Math.max(1, sixteenthsOf(end - start, bpm)),
    });
    lastEnd = Math.max(end, lastEnd ?? end);
  }
  return notes;
}

function greatestDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestDivisor(right, left % right);
}

/** A note's value as a note value slot saves it: 4 sixteenths is `1/4`, 6 is `3/8`. */
export function noteValueText(sixteenths: number): string {
  const divisor = greatestDivisor(sixteenths, 16);
  return `${String(sixteenths / divisor)}/${String(16 / divisor)}`;
}

// Each key writes the kind of block it came from, as v3's keyboard does.
function keyBlock(key: ToolKey): NewBlock {
  if (key.kind === 'pitch')
    return { name: 'music.pitch', slots: { pitch: keyPitch(key.semitone) } };
  if (key.kind === 'hertz') return { name: 'music.hertz', slots: { hz: key.hertz } };
  return { name: 'drums.play-drum', slots: { drum: key.drum } };
}

/** The blocks for the recording: `set-tempo` at its tempo, then a `note` for each note, holding its keys' blocks or a rest. */
export function recordingBlocks(notes: readonly RecordedNote[], bpm: number): NewBlock[] {
  const tempo = { name: 'music.set-tempo', slots: { bpm, 'beat-value': '1/4' } };
  const noteBlocks = notes.map((note) => {
    const inside = note.keys.length === 0 ? [{ name: 'music.rest' }] : note.keys.map(keyBlock);
    return {
      name: 'music.note',
      slots: { value: noteValueText(note.sixteenths) },
      inside: { do: inside },
    };
  });
  return [tempo, ...noteBlocks];
}
