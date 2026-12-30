import { makeFraction } from '@rbs/plugin-api';
import type { NewBlock } from '@rbs/plugin-api';
import type { ToolKey } from './tool-keys';

/** One key press as played: its key, and when it started and ended, in page milliseconds. */
export type Press = { key: ToolKey; start: number; end: number };

/** A recorded note, ready to write: its keys (none for a rest) and its length in sixteenth notes. */
export type RecordedNote = { keys: ToolKey[]; sixteenths: number };

/** Names a piano key, by semitones above C0, as a pitch slot saves it, like music's `spellInProjectKey`. */
export type SpellPitch = (semitones: number) => { name: string; octave: number };

// Keys pressed within this of each other are one chord.
const CHORD_MILLISECONDS = 100;
const MILLISECONDS_PER_MINUTE = 60_000;
// Lengths round to the nearest sixteenth note, the shortest.
const SIXTEENTHS_PER_BEAT = 4;
const SIXTEENTHS_PER_WHOLE_NOTE = 16;
// A longer pause is time to think, not music.
const LONGEST_REST = SIXTEENTHS_PER_WHOLE_NOTE;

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

/** The notes the presses make: chords of keys pressed together, and rests for the gaps between, each at least a sixteenth and at most a whole note. */
export function recordNotes(presses: readonly Press[], bpm: number): RecordedNote[] {
  const notes: RecordedNote[] = [];
  const chords = groupChords(presses);
  let lastEnd: number | undefined;
  chords.forEach((chord, index) => {
    const start = chord[0]?.start ?? 0;
    // The blocks play one note after another, so a key held on ends where the next chord starts.
    const nextStart = chords[index + 1]?.[0]?.start ?? Infinity;
    const end = Math.min(nextStart, Math.max(...chord.map((press) => press.end)));
    const gap = lastEnd === undefined ? 0 : sixteenthsOf(start - lastEnd, bpm);
    if (gap > 0) notes.push({ keys: [], sixteenths: Math.min(gap, LONGEST_REST) });
    notes.push({
      keys: chord.map((press) => press.key),
      sixteenths: Math.max(1, sixteenthsOf(end - start, bpm)),
    });
    lastEnd = end;
  });
  return notes;
}

/** A note's value as a note value slot saves it: 4 sixteenths is `1/4`, 6 is `3/8`. */
export function noteValueText(sixteenths: number): string {
  const { top, bottom } = makeFraction(sixteenths, SIXTEENTHS_PER_WHOLE_NOTE);
  return `${String(top)}/${String(bottom)}`;
}

// Each key writes the kind of block it came from.
function keyBlock(key: ToolKey, spell: SpellPitch): NewBlock {
  if (key.kind === 'pitch') return { name: 'music.pitch', slots: { pitch: spell(key.semitone) } };
  if (key.kind === 'hertz') return { name: 'music.hertz', slots: { hz: key.hertz } };
  return { name: 'drums.play-drum', slots: { drum: key.drum } };
}

/** The blocks for the recording: `set-tempo` at its tempo, then a `note` for each note, holding its keys' blocks or a rest. With an instrument, the notes go inside a `set-instrument` of it. */
export function recordingBlocks(
  notes: readonly RecordedNote[],
  bpm: number,
  spell: SpellPitch,
  instrument: string | undefined,
): NewBlock[] {
  const tempo = { name: 'music.set-tempo', slots: { bpm, 'beat-value': '1/4' } };
  const noteBlocks = notes.map((note) => {
    const keyBlocks = note.keys.map((key) => keyBlock(key, spell));
    const inside = note.keys.length === 0 ? [{ name: 'music.rest' }] : keyBlocks;
    return {
      name: 'music.note',
      slots: { value: noteValueText(note.sixteenths) },
      inside: { do: inside },
    };
  });
  if (instrument === undefined) return [tempo, ...noteBlocks];
  const setInstrument = { name: 'music.set-instrument', slots: { instrument } };
  return [tempo, { ...setInstrument, inside: { do: noteBlocks } }];
}
