import type { Fraction } from '@rbs/plugin-api';
import { lyricsOf } from './lyrics';
import { layOutMeasures } from './measures';
import { marksOf } from './note-marks';
import { eventsOf, notesOnStaff } from './part-events';
import type { PartState } from './part-events';
import { pickupIn } from './pickup';
import type { PlayedNote, PlayedPitch, PlayedThread } from './played-notes';
import type { WriteDrum } from './score-drum';
import { cutAtBars } from './shared-bars';
import type { BarPlan } from './shared-bars';
import type { NoteSource, ScoreDrum, ScorePart, ScorePitch } from './services';
import { midiNumberOf, spellPitch } from './spell-pitch';
import type { ScoreEvent } from './tuplets';

// A part mostly in octave 3 or lower is on the bass clef. An average pitch of E2 or lower, or A5 or
// higher, sits far off the staff, so an octave clef saves the many ledger lines.
const HIGHEST_BASS_OCTAVE = 3;
const HIGHEST_BASS_8VB_MIDI_NUMBER = 40;
const LOWEST_TREBLE_8VA_MIDI_NUMBER = 81;

/** What every part of a thread is written with: its name, its start, the tuning, its pickup, how its drums are written, and the bars it shares with the other parts, if it does. */
export type PartFrame = {
  name: string;
  start: PartState;
  a4: number;
  pickup: Fraction | undefined;
  writeDrum: WriteDrum;
  bars?: BarPlan;
};

function clefOf(pitches: readonly ScorePitch[]): ScorePart['clef'] {
  const midiNumbers = pitches.reduce((total, pitch) => total + midiNumberOf(pitch), 0);
  const averagePitch = midiNumbers / pitches.length;
  if (averagePitch <= HIGHEST_BASS_8VB_MIDI_NUMBER) return 'bass-8vb';
  if (averagePitch >= LOWEST_TREBLE_8VA_MIDI_NUMBER) return 'treble-8va';
  const octaves = pitches.reduce((total, pitch) => total + pitch.octave, 0);
  return Math.round(octaves / pitches.length) <= HIGHEST_BASS_OCTAVE ? 'bass' : 'treble';
}

// In shared bars, the part has the plan's meters and pickup in place of its own.
function withMeasures(
  part: ScorePart,
  events: readonly ScoreEvent[],
  { pickup: ownPickup, bars }: PartFrame,
): ScorePart {
  const meter = bars?.meters[0]?.meter ?? part.meter;
  const pickup = pickupIn(meter, bars === undefined ? ownPickup : bars.pickup);
  const cut = bars === undefined ? events : cutAtBars(events, bars);
  const measures = layOutMeasures(cut, meter, pickup);
  return { ...part, meter, measures, ...(pickup === undefined ? {} : { pickup }) };
}

// Only the blocks of the sounds this part writes stay, in the same order as its sounds.
function keptSource(
  note: PlayedNote,
  isPitchKept: (index: number) => boolean,
  isDrumKept: (index: number) => boolean,
): { source?: NoteSource } {
  const source = note.source;
  if (source === undefined) return {};
  const pitchBlocks = source.pitchBlocks.filter((_block, index) => isPitchKept(index));
  const drumBlocks = source.drumBlocks.filter((_block, index) => isDrumKept(index));
  return { source: { ...source, pitchBlocks, drumBlocks } };
}

// A pitch is tied to the next note when that note holds the same pitch on instead of striking it.
function isTiedOn(pitch: PlayedPitch, next: PlayedNote | undefined): boolean {
  if (pitch.hz === undefined || next === undefined) return false;
  return next.pitches.some((held) => held.isHeld && held.hz === pitch.hz);
}

// The pitches of a chord that the next note holds on, by their places. A single pitch held on ties its whole note.
function tiesOf(written: readonly PlayedPitch[], next: PlayedNote | undefined) {
  const tiedPitches = written.flatMap((pitch, place) => (isTiedOn(pitch, next) ? [place] : []));
  if (tiedPitches.length === 0) return {};
  return written.length === 1 ? { isTiedToNext: true } : { tiedPitches };
}

/** A thread's pitches as one part, or undefined when it played none. */
export function pitchedPart(thread: PlayedThread, frame: PartFrame): ScorePart | undefined {
  const { key, meter } = frame.start;
  const notes = notesOnStaff(thread.notes, (note) => note.pitches.length > 0);
  // Only the pitches carry markings and words; the drum staff has none.
  const marks = marksOf(notes);
  const lyrics = lyricsOf(notes);
  const events = eventsOf(notes, frame.start, (note, index, keyThen) => {
    const spelling = { a4: frame.a4, isFlat: keyThen.fifths < 0 };
    const noteMarks = marks[index];
    const noteLyrics = lyrics[index] ?? [];
    const spelled = note.pitches.map((pitch) => spellPitch(pitch, spelling));
    const written = note.pitches.filter((_pitch, place) => spelled[place] !== undefined);
    return {
      pitches: spelled.filter((pitch) => pitch !== undefined),
      drums: [],
      length: note.value,
      ...keptSource(
        note,
        (place) => spelled[place] !== undefined,
        () => false,
      ),
      ...(noteMarks === undefined ? {} : { marks: noteMarks }),
      ...(noteLyrics.length === 0 ? {} : { lyrics: noteLyrics }),
      ...tiesOf(written, notes[index + 1]),
    };
  });
  const pitches = events.flatMap((event) => event.pitches);
  if (pitches.length === 0) return undefined;
  const clef = clefOf(pitches);
  return withMeasures({ name: frame.name, clef, key, meter, measures: [] }, events, frame);
}

// The first note of a percussion line names its sounds, then each note whose sounds are new.
function nameSounds(part: ScorePart): void {
  let shown = '';
  for (const note of part.measures.flatMap((measure) => measure.notes)) {
    const names = note.drums.map((drum) => drum.name);
    if (names.length === 0 || names.join() === shown) continue;
    note.soundNames = names;
    shown = names.join();
  }
}

// The drum kit staff holds the kit's sounds; the percussion line every other sound.
/** A thread's drum kit (`kit`) or percussion line (`line`) as one part, or undefined when it played none there. */
export function drumPart(
  thread: PlayedThread,
  frame: PartFrame,
  staff: ScoreDrum['staff'],
): ScorePart | undefined {
  const drumsOf = (note: PlayedNote) => note.drums.map((drum) => frame.writeDrum(drum));
  const isOnStaff = (note: PlayedNote) => drumsOf(note).some((drum) => drum.staff === staff);
  if (!thread.notes.some(isOnStaff)) return undefined;
  const events = eventsOf(notesOnStaff(thread.notes, isOnStaff), frame.start, (note) => {
    const drums = drumsOf(note);
    return {
      pitches: [],
      drums: drums.filter((drum) => drum.staff === staff),
      length: note.value,
      ...keptSource(
        note,
        () => false,
        (place) => drums[place]?.staff === staff,
      ),
    };
  });
  const { key, meter } = frame.start;
  const clef = staff === 'kit' ? 'percussion' : 'percussion-line';
  const empty: ScorePart = { name: frame.name, clef, key, meter, measures: [] };
  const part = withMeasures(empty, events, frame);
  if (staff === 'line') nameSounds(part);
  return part;
}
