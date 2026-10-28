import { addFractions, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction, HeadlessRender, PlainObject, Project } from '@rbs/plugin-api';
import { scoreDrum } from './drum-names';
import { keyOfSettings, keySignature } from './key-signature';
import { barLengthOf, layOutMeasures } from './measures';
import { marksOf } from './note-marks';
import { isLess } from './note-heads';
import type { PlayedChange } from './played-changes';
import { pickupOfStack } from './pickup';
import { readPlayedThreads } from './played-notes';
import type { PlayedNote, PlayedThread } from './played-notes';
import type { Score, ScoreChange, ScoreKey, ScoreMeter, ScorePart, ScorePitch } from './services';
import { spellPitch } from './spell-pitch';
import type { ScoreEvent } from './tuplets';

// The music plugin's own defaults, used when a project has no music settings (11 §5.5).
const DEFAULT_TEMPO = 90;
const DEFAULT_METER: ScoreMeter = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };
const DEFAULT_A4 = 440;
// v3 writes a part whose pitches sit mostly in octave 3 or lower in the bass clef (v3 lilypond.js).
const HIGHEST_BASS_OCTAVE = 3;

function musicSettings(project: Project): PlainObject {
  return project.settings.music ?? {};
}

function tempoOfSetting(project: Project): number {
  const setting = musicSettings(project).tempo;
  return typeof setting === 'number' ? setting : DEFAULT_TEMPO;
}

function meterOfSetting(project: Project): ScoreMeter {
  const setting = musicSettings(project).meter;
  const [beats, value] = typeof setting === 'string' ? setting.split('/') : [];
  if (beats === undefined || value === undefined) return DEFAULT_METER;
  return { beatsPerBar: Number(beats), beatValue: makeFraction(1, Number(value)) };
}

/** The key, meter and tempo a part has reached, so a change is written only when it changes something. */
type PartState = { key: ScoreKey; meter: ScoreMeter; tempo: number };

// Fractions are kept in lowest terms, so the same value has the same top and bottom.
function isSameMeter(first: ScoreMeter, second: ScoreMeter): boolean {
  const { beatValue } = first;
  return (
    first.beatsPerBar === second.beatsPerBar &&
    beatValue.top === second.beatValue.top &&
    beatValue.bottom === second.beatValue.bottom
  );
}

function isSameKey(first: ScoreKey, second: ScoreKey): boolean {
  const { tonic } = first;
  return (
    first.mode === second.mode &&
    tonic.step === second.tonic.step &&
    tonic.alter === second.tonic.alter
  );
}

// Moves the state on, and gives back only what really changed, or nothing.
function writtenChange(state: PartState, played: PlayedChange): ScoreChange | undefined {
  const key =
    played.key === undefined ? undefined : keySignature(played.key.tonic, played.key.mode);
  const change: ScoreChange = {};
  if (key !== undefined && !isSameKey(key, state.key)) change.key = key;
  if (played.meter !== undefined && !isSameMeter(played.meter, state.meter)) {
    change.meter = played.meter;
  }
  if (played.tempo !== undefined && played.tempo !== state.tempo) change.tempo = played.tempo;
  Object.assign(state, change);
  return Object.keys(change).length === 0 ? undefined : change;
}

// A gap before a note is a rest; notes are taken in the order they were played.
function eventsOf(
  notes: readonly PlayedNote[],
  start: PartState,
  content: (note: PlayedNote, index: number) => Omit<ScoreEvent, 'change'>,
) {
  const events: ScoreEvent[] = [];
  const state = { ...start };
  let position: Fraction = makeFraction(0, 1);
  notes.forEach((note, index) => {
    if (isLess(position, note.start)) {
      events.push({ pitches: [], drums: [], length: subtractFractions(note.start, position) });
    }
    // The first note's change is the part's start, written in its head.
    const change =
      index === 0 || note.change === undefined ? undefined : writtenChange(state, note.change);
    const event = content(note, index);
    events.push(change === undefined ? event : { ...event, change });
    position = addFractions(note.start, note.value);
  });
  return events;
}

function clefOf(pitches: readonly ScorePitch[]): ScorePart['clef'] {
  const octaves = pitches.reduce((total, pitch) => total + pitch.octave, 0);
  return Math.round(octaves / pitches.length) <= HIGHEST_BASS_OCTAVE ? 'bass' : 'treble';
}

// A pickup as long as a bar, or longer, is no pickup.
function withPickup(
  part: ScorePart,
  events: readonly ScoreEvent[],
  pickup: Fraction | undefined,
): ScorePart {
  const usable =
    pickup !== undefined && isLess(pickup, barLengthOf(part.meter)) ? pickup : undefined;
  const measures = layOutMeasures(events, part.meter, usable);
  return usable === undefined ? { ...part, measures } : { ...part, measures, pickup: usable };
}

type PartFrame = { name: string; start: PartState; a4: number; pickup: Fraction | undefined };

function pitchedPart(thread: PlayedThread, frame: PartFrame): ScorePart | undefined {
  const { key, meter } = frame.start;
  const spelling = { a4: frame.a4, isFlat: key.fifths < 0 };
  // Only the pitches carry markings; v3 writes none on its drum staff.
  const marks = marksOf(thread.notes);
  const events = eventsOf(thread.notes, frame.start, (note, index) => {
    const noteMarks = marks[index];
    return {
      pitches: note.pitches.flatMap((pitch) => spellPitch(pitch, spelling) ?? []),
      drums: [],
      length: note.value,
      ...(noteMarks === undefined ? {} : { marks: noteMarks }),
    };
  });
  const pitches = events.flatMap((event) => event.pitches);
  if (pitches.length === 0) return undefined;
  const clef = clefOf(pitches);
  return withPickup({ name: frame.name, clef, key, meter, measures: [] }, events, frame.pickup);
}

function drumPart(thread: PlayedThread, frame: PartFrame): ScorePart | undefined {
  if (thread.notes.every((note) => note.drums.length === 0)) return undefined;
  const events = eventsOf(thread.notes, frame.start, (note) => ({
    pitches: [],
    drums: note.drums.map(scoreDrum),
    length: note.value,
  }));
  const { key, meter } = frame.start;
  const part: ScorePart = { name: frame.name, clef: 'percussion', key, meter, measures: [] };
  return withPickup(part, events, frame.pickup);
}

// A part starts with what its thread set before its first note, else the project's settings.
function startOf(project: Project, thread: PlayedThread, tempo: number): PartState {
  const first = thread.notes[0]?.change;
  const key = first?.key;
  return {
    key: key === undefined ? keyOfSettings(project) : keySignature(key.tonic, key.mode),
    meter: first?.meter ?? meterOfSetting(project),
    tempo: first?.tempo ?? tempo,
  };
}

/** Reads a render as a score: a part for each thread's pitches and one for its drums, in the order threads started. */
export function readScore(project: Project, render: HeadlessRender): Score {
  const a4Setting = musicSettings(project).a4;
  const a4 = typeof a4Setting === 'number' ? a4Setting : DEFAULT_A4;
  const threads = readPlayedThreads(render);
  const starts = threads.map((thread) => startOf(project, thread, tempoOfSetting(project)));
  const parts = threads.flatMap((thread, index) => {
    const start = starts[index] ?? startOf(project, thread, tempoOfSetting(project));
    const pickup = pickupOfStack(project, thread.stack);
    const frame: PartFrame = { name: thread.name, start, a4, pickup };
    return [pitchedPart(thread, frame), drumPart(thread, frame)].filter(
      (part) => part !== undefined,
    );
  });
  // The score's tempo is the one its first part starts at, written once at the top.
  return { title: project.title, tempo: starts[0]?.tempo ?? tempoOfSetting(project), parts };
}
