import { addFractions, makeFraction, readFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction, HeadlessRender, PlainObject, Project, SentMessage } from '@rbs/plugin-api';
import { scoreDrum } from './drum-names';
import { keyOfStack } from './key-signature';
import { layOutMeasures } from './measures';
import { isLess } from './note-heads';
import { readPlayedThreads } from './played-notes';
import type { PlayedNote, PlayedThread } from './played-notes';
import type { Score, ScoreKey, ScoreMeter, ScorePart, ScorePitch } from './services';
import { spellPitch } from './spell-pitch';
import type { ScoreEvent } from './tuplets';

// The music plugin's own defaults, used when a project has no music settings (11 §5.5).
const DEFAULT_TEMPO = 90;
const DEFAULT_METER: ScoreMeter = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };
const DEFAULT_A4 = 440;
// v3 writes a part whose pitches sit mostly in octave 3 or lower in the bass clef (v3 lilypond.js).
const HIGHEST_BASS_OCTAVE = 3;

type MeterChanged = { thread: number; beatsPerBar: number; beatValue: string };
type TempoChanged = { bpm: number };

function musicSettings(project: Project): PlainObject {
  return project.settings.music ?? {};
}

function firstTempo(project: Project, messages: readonly SentMessage[]): number {
  const message = messages.find((sent) => sent.name === 'music.tempoChanged');
  // The music plugin sends exactly TempoChanged's fields as `music.tempoChanged` (plugins/music/README.md).
  if (message !== undefined) return (message.data as TempoChanged).bpm;
  const setting = musicSettings(project).tempo;
  return typeof setting === 'number' ? setting : DEFAULT_TEMPO;
}

function meterOfSetting(project: Project): ScoreMeter {
  const setting = musicSettings(project).meter;
  const [beats, value] = typeof setting === 'string' ? setting.split('/') : [];
  if (beats === undefined || value === undefined) return DEFAULT_METER;
  return { beatsPerBar: Number(beats), beatValue: makeFraction(1, Number(value)) };
}

function meterOfThread(project: Project, messages: readonly SentMessage[], thread: number) {
  for (const message of messages) {
    if (message.name !== 'music.meterChanged') continue;
    // The music plugin sends exactly MeterChanged as `music.meterChanged` (plugins/music/README.md).
    const changed = message.data as MeterChanged;
    const beatValue = readFraction(changed.beatValue);
    if (changed.thread === thread && beatValue !== undefined) {
      return { beatsPerBar: changed.beatsPerBar, beatValue };
    }
  }
  return meterOfSetting(project);
}

// A gap before a note is a rest; notes are taken in the order they were played.
function eventsOf(notes: readonly PlayedNote[], content: (note: PlayedNote) => ScoreEvent) {
  const events: ScoreEvent[] = [];
  let position: Fraction = makeFraction(0, 1);
  for (const note of notes) {
    if (isLess(position, note.start)) {
      events.push({ pitches: [], drums: [], length: subtractFractions(note.start, position) });
    }
    events.push(content(note));
    position = addFractions(note.start, note.value);
  }
  return events;
}

function clefOf(pitches: readonly ScorePitch[]): ScorePart['clef'] {
  const octaves = pitches.reduce((total, pitch) => total + pitch.octave, 0);
  return Math.round(octaves / pitches.length) <= HIGHEST_BASS_OCTAVE ? 'bass' : 'treble';
}

type PartFrame = { name: string; key: ScoreKey; meter: ScoreMeter; a4: number };

function pitchedPart(thread: PlayedThread, frame: PartFrame): ScorePart | undefined {
  const spelling = { a4: frame.a4, isFlat: frame.key.fifths < 0 };
  const events = eventsOf(thread.notes, (note) => ({
    pitches: note.pitches.flatMap((pitch) => spellPitch(pitch, spelling) ?? []),
    drums: [],
    length: note.value,
  }));
  const pitches = events.flatMap((event) => event.pitches);
  if (pitches.length === 0) return undefined;
  const { name, key, meter } = frame;
  return { name, clef: clefOf(pitches), key, meter, measures: layOutMeasures(events, meter) };
}

function drumPart(thread: PlayedThread, frame: PartFrame): ScorePart | undefined {
  if (thread.notes.every((note) => note.drums.length === 0)) return undefined;
  const events = eventsOf(thread.notes, (note) => ({
    pitches: [],
    drums: note.drums.map(scoreDrum),
    length: note.value,
  }));
  const { name, key, meter } = frame;
  return { name, clef: 'percussion', key, meter, measures: layOutMeasures(events, meter) };
}

/** Reads a render as a score: a part for each thread's pitches and one for its drums, in the order threads started. */
export function readScore(project: Project, render: HeadlessRender): Score {
  const a4Setting = musicSettings(project).a4;
  const a4 = typeof a4Setting === 'number' ? a4Setting : DEFAULT_A4;
  const parts = readPlayedThreads(render).flatMap((thread) => {
    const frame: PartFrame = {
      name: thread.name,
      key: keyOfStack(project, thread.stack),
      meter: meterOfThread(project, render.messages, thread.thread),
      a4,
    };
    return [pitchedPart(thread, frame), drumPart(thread, frame)].filter(
      (part) => part !== undefined,
    );
  });
  return { title: project.title, tempo: firstTempo(project, render.messages), parts };
}
