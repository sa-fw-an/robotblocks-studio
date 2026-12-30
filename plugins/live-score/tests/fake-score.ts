import { fractionToNumber, makeFraction, readFraction } from '@rbs/plugin-api';
import type { Fraction, Project } from '@rbs/plugin-api';
import type {
  HeardNote,
  HeardScore,
  ScoreDrum,
  ScoreMeasure,
  ScoreMeter,
  ScorePart,
  ScorePitch,
  WrittenNote,
} from '../../score/services';
import { scoreDrumAt } from './score-drums';

// A plugin's tests may not import another plugin, so the score service is a small stand-in: each
// heard note is one written note in the bar of 4/4 it starts in, with no rests, ties or tuplets.

const SOLFEGE: Record<string, string> = {
  do: 'C',
  re: 'D',
  mi: 'E',
  fa: 'F',
  sol: 'G',
  la: 'A',
  ti: 'B',
};
const NAMED_PITCH = /^(do|re|mi|fa|sol|la|ti|[A-G])([♯♭]?)\s*(-?\d+)/u;
const C_MAJOR = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };

function writtenPitch(text: string): ScorePitch {
  const [, name = 'C', sign = '', octave = '4'] = NAMED_PITCH.exec(text) ?? [];
  const alter = sign === '♯' ? 1 : sign === '♭' ? -1 : 0;
  return { step: SOLFEGE[name] ?? name, alter, octave: Number(octave) };
}

// Sounds outside the stand-in's drum kit, which go on the percussion line.
const LINE_SOUNDS = ['drums.gong', 'drums.dog'];

/** The stand-in's drum table: a snare on C5, the gong and the dog on the percussion line, every other drum on the hi-hat's G5 with an × head. */
export function placeDrum(instrument: string): ScoreDrum {
  if (instrument === 'drums.snare') return scoreDrumAt(instrument, 'C5');
  if (LINE_SOUNDS.includes(instrument)) return scoreDrumAt(instrument, 'B4');
  return scoreDrumAt(instrument, 'G5', 'x');
}

type PartKind = 'pitch' | 'kit' | 'line';

function soundsOf(heard: HeardNote, kind: PartKind) {
  const pitches = kind === 'pitch' ? heard.pitches : [];
  const isOnLine = (instrument: string) => LINE_SOUNDS.includes(instrument);
  const drums = heard.drums.filter(({ instrument }) =>
    kind === 'pitch' ? false : isOnLine(instrument) === (kind === 'line'),
  );
  return { pitches, drums };
}

function writtenNote(heard: HeardNote, kind: PartKind): WrittenNote {
  const { pitches, drums } = soundsOf(heard, kind);
  return {
    pitches: pitches.map(({ text }) => writtenPitch(text)),
    drums: drums.map(({ instrument }) => placeDrum(instrument)),
    value: heard.value,
    dots: 0,
    length: heard.value,
    isTiedToNext: false,
    source: {
      at: heard.at,
      seconds: heard.seconds,
      block: heard.block,
      pitchBlocks: pitches.map(({ block }) => block),
      drumBlocks: drums.map(({ block }) => block),
    },
  };
}

// A pickup is the end of a bar, so the stand-in moves every note on by the rest of that bar.
function barOf(note: HeardNote, pickup: Fraction | undefined): number {
  const place = fractionToNumber(note.start);
  return Math.floor(pickup === undefined ? place : place + 1 - fractionToNumber(pickup));
}

function partOf(
  notes: readonly HeardNote[],
  kind: PartKind,
  pickup: Fraction | undefined,
): ScorePart | undefined {
  const sounding = notes.filter((note) => {
    const { pitches, drums } = soundsOf(note, kind);
    return pitches.length + drums.length > 0;
  });
  if (sounding.length === 0) return undefined;
  const measures: ScoreMeasure[] = [];
  let shown = '';
  for (const note of sounding) {
    const bar = barOf(note, pickup);
    while (measures.length <= bar) measures.push({ notes: [] });
    const written = writtenNote(note, kind);
    const names = written.drums.map((drum) => drum.name);
    if (kind === 'line' && names.join() !== shown) written.soundNames = names;
    shown = names.join();
    measures[bar]?.notes.push(written);
  }
  const clefs: Record<PartKind, ScorePart['clef']> = {
    pitch: 'treble',
    kit: 'percussion',
    line: 'percussion-line',
  };
  const clef = clefs[kind];
  const part: ScorePart = { name: '', clef, key: C_MAJOR, meter: FOUR_FOUR, measures };
  return pickup === undefined ? part : { ...part, pickup };
}

/** The stand-in's `meterNumbers`, by the score service's rule: 2 beats of 3/8 shows 6 over 8. */
export function meterNumbers(meter: ScoreMeter): { top: number; bottom: number } {
  return { top: meter.beatsPerBar * meter.beatValue.top, bottom: meter.beatValue.bottom };
}

/** The stand-in's `writeHeard`. */
export function writeHeard(notes: readonly HeardNote[], pickup: Fraction | undefined): HeardScore {
  const pitch = partOf(notes, 'pitch', pickup);
  const kit = partOf(notes, 'kit', pickup);
  const line = partOf(notes, 'line', pickup);
  return {
    ...(pitch === undefined ? {} : { pitch }),
    ...(kit === undefined ? {} : { kit }),
    ...(line === undefined ? {} : { line }),
    tempo: 90,
  };
}

/** The stand-in's `pickupOf`: the length of the stack's top block when it is a `music.pickup`. */
export function pickupOf(project: Project, stack: string): Fraction | undefined {
  const top = project.blocks[stack];
  const length = top?.slots?.length;
  if (top?.name !== 'music.pickup' || typeof length !== 'string') return undefined;
  return readFraction(length);
}

/** The stand-in's `countWaits`: no thread waits. */
export function countWaits(): () => Fraction {
  return () => makeFraction(0, 1);
}
