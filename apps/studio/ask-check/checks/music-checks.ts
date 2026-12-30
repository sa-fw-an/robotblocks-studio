import type { Check } from '../ask-types';
import type { HeardNote, Played } from '../play-project';
import { hasCount } from './count-check';

const QUARTERS_IN_WHOLE = 4;
const SECONDS_IN_MINUTE = 60;
// Notes a blink apart start together, as people hear them.
const TOGETHER_SECONDS = 0.03;
const BASS_BELOW_SEMITONES = 5;
// People ask for "120" and hear 122 as the same.
const TEMPO_SLACK = 0.03;
// A passing note or two outside the key is still in the key.
const IN_KEY_SHARE = 0.9;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// The sixth and seventh notes of a minor scale can both be raised.
const MINOR = [0, 2, 3, 5, 7, 8, 9, 10, 11];
const LETTERS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Finer than any triplet note people write.
const SMALLEST_TRIPLET = 48;

function letterOf({ pitch }: HeardNote): string {
  return LETTERS[Math.round(pitch) % LETTERS.length] ?? '';
}

function inOrder(notes: readonly HeardNote[]): HeardNote[] {
  return notes.toSorted((first, second) => first.at - second.at || first.pitch - second.pitch);
}

/** The notes that start at each moment, the lowest first. */
function momentsOf(notes: readonly HeardNote[]): HeardNote[][] {
  const moments: HeardNote[][] = [];
  for (const note of inOrder(notes)) {
    const [first] = moments.at(-1) ?? [];
    if (first && note.at - first.at <= TOGETHER_SECONDS) moments.at(-1)?.push(note);
    else moments.push([note]);
  }
  return moments.map((moment) => moment.toSorted((low, high) => low.pitch - high.pitch));
}

/** How many whole notes the music lasts. */
function barsOf({ notes, hits, wholeNote = Infinity }: Played): number {
  const ends = [...notes.map(({ at, length }) => at + length), ...hits.map(({ at }) => at)];
  return Math.max(0, ...ends) / wholeNote;
}

export function playsNotes(least: number, most?: number): Check {
  return hasCount('notes', ({ notes }) => notes, least, most);
}

/** Drums, any or one kind: the names count that match. */
export function playsDrums(least: number, kind = /./, most?: number): Check {
  const find = ({ hits }: Played) => hits.filter(({ drum }) => kind.test(drum));
  return hasCount(`drum hits like ${String(kind)}`, find, least, most);
}

export const playsNoDrums = playsDrums(0, /./, 0);

export function playsInstrument(kind: RegExp): Check {
  const find = ({ notes }: Played) => notes.filter(({ instrument }) => kind.test(instrument));
  return hasCount(`notes on ${String(kind)}`, find, 1);
}

export function hasNote(letter: string): Check {
  const find = ({ notes }: Played) => notes.filter((note) => letterOf(note) === letter);
  return hasCount(`${letter} notes`, find, 1);
}

/** At least this many notes start at the same moment, this many times. */
export function playsChords(size: number, times: number): Check {
  const find = ({ notes }: Played) => momentsOf(notes).filter(({ length }) => length >= size);
  return hasCount('chords', find, times);
}

export function hasMeter(meter: RegExp): Check {
  return hasCount('such meters', ({ meters }) => meters.filter((found) => meter.test(found)), 1);
}

/** A long note then a short one, again and again, as swing makes them. */
export const swings = hasCount(
  'long notes before a short one',
  ({ notes }) =>
    inOrder(notes).filter(({ length }, index, line) => {
      const ratio = length / (line[index + 1]?.length ?? Infinity);
      return ratio > 1.2 && ratio < 3.2;
    }),
  4,
);

/** A part that sounds well below another at the same time. */
export const hasBass = hasCount(
  'low notes under the tune',
  ({ notes }) =>
    notes.filter((low) =>
      notes.some(
        (high) =>
          high.pitch - low.pitch >= BASS_BELOW_SEMITONES &&
          high.at < low.at + low.length &&
          high.at + high.length > low.at,
      ),
    ),
  4,
);

/** Notes that come back softer, again and again: an echo made of notes. */
export const repeatsSofter = hasCount(
  'notes that come back softer',
  ({ notes }) =>
    notes.filter(({ pitch, at, volume }) =>
      notes.some((other) => other.pitch === pitch && other.at > at && other.volume < volume * 0.85),
    ),
  3,
);

/** Notes a third of a half, a quarter or an eighth note apart. */
export const playsTriplets = hasCount(
  'triplet notes',
  ({ notes, wholeNote = Infinity }) => {
    const starts = momentsOf(notes).map(([first]) => first?.at ?? 0);
    const isNear = (value: number) => Math.abs(value - Math.round(value)) < 0.05;
    return starts.slice(1).filter((at, index) => {
      const step = ((at - (starts[index] ?? 0)) / wholeNote) * SMALLEST_TRIPLET;
      return isNear(step) && !isNear(step / 3);
    });
  },
  4,
);

/** One key of the piano sounds at two heights a hair apart, as in two tunings. */
export const playsTwoTunings = hasCount(
  'notes in a second tuning',
  ({ notes }) =>
    notes.filter(({ pitch }) =>
      notes.some((other) => pitch - other.pitch > 0.005 && pitch - other.pitch < 0.4),
    ),
  1,
);

/** At least this many bars of 4/4, or as long. */
export function lastsBars(least: number): Check {
  return ({ after }) => {
    const bars = barsOf(after);
    // The last note may be cut a little short, as staccato does.
    return bars >= least - 0.3 ? undefined : `it lasts ${bars.toFixed(1)} bars, not ${least}`;
  };
}

/** The speed in quarter notes a minute, however the program sets it. */
export function playsAtTempo(bpm: number): Check {
  return ({ after: { wholeNote = Infinity } }) => {
    const tempo = (SECONDS_IN_MINUTE * QUARTERS_IN_WHOLE) / wholeNote;
    const isNear = Math.abs(tempo / bpm - 1) <= TEMPO_SLACK;
    return isNear ? undefined : `its tempo is ${tempo.toFixed(0)}, not ${bpm}`;
  };
}

/** Three beats in a bar: a meter that says so, or a length that fits bars of three and not of four. */
export const playsInThree: Check = ({ after }) => {
  if (after.meters.some((meter) => /^(3|6|9|12)\//.test(meter))) return undefined;
  const quarters = Math.round(barsOf(after) * QUARTERS_IN_WHOLE);
  const isInThree = quarters >= 6 && quarters % 3 === 0 && quarters % 4 !== 0;
  return isInThree ? undefined : 'it is not in three';
};

/** A tune worth the name: several pitches and more than one note length. */
export const isRealTune: Check = ({ after: { notes } }) => {
  const pitches = new Set(notes.map(({ pitch }) => Math.round(pitch))).size;
  const lengths = new Set(notes.map(({ length }) => length.toFixed(2))).size;
  if (pitches >= 5 && lengths >= 2) return undefined;
  return `it is no real tune: ${pitches} pitches and ${lengths} note lengths`;
};

/** Nearly all notes from this key, with its first note, the tonic, at the start or the end. */
export function isInKey(tonic: string, mode: 'major' | 'minor'): Check {
  const scale = (mode === 'major' ? MAJOR : MINOR).map(
    (step) => LETTERS[(LETTERS.indexOf(tonic) + step) % LETTERS.length],
  );
  return ({ after: { notes } }) => {
    const share = notes.filter((note) => scale.includes(letterOf(note))).length / notes.length;
    if (!(share >= IN_KEY_SHARE)) {
      return `${Math.round(share * 100)}% of its notes are in ${tonic} ${mode}`;
    }
    const moments = momentsOf(notes);
    const ends = [moments[0], moments.at(-1)].flatMap((moment = []) => [
      ...moment.slice(0, 1),
      ...moment.slice(-1),
    ]);
    const hasTonic = ends.some((note) => letterOf(note) === tonic);
    return hasTonic ? undefined : `it neither starts nor ends on ${tonic}`;
  };
}

/** At least a third of the notes sound with another note or a drum. */
export const hasPartsTogether: Check = ({ after: { notes, hits } }) => {
  const sounds = [...notes, ...hits.map(({ at }) => ({ at, length: TOGETHER_SECONDS }))];
  const withAnother = notes.filter((note) =>
    sounds.some(
      (other) =>
        other !== note &&
        other.at < note.at + note.length - TOGETHER_SECONDS &&
        other.at + other.length > note.at + TOGETHER_SECONDS / 2,
    ),
  );
  const isTogether = withAnother.length > 0 && withAnother.length * 3 >= notes.length;
  return isTogether ? undefined : 'its parts do not play together';
};

function stepsOf(pitches: readonly number[]): string {
  const steps = pitches.slice(1).map((pitch, index) => pitch - (pitches[index] ?? 0));
  return `,${steps.join()},`;
}

/** Some part plays these steps, in semitones from its first note, in any key, as its top line. With `voices`, that many parts do, each starting at another time. */
export function playsTune(title: string, fromFirst: readonly number[], voices = 1): Check {
  const wanted = stepsOf(fromFirst);
  const findStarts = ({ notes }: Played) => {
    const parts = Map.groupBy(notes, ({ thread, instrument }) => `${thread} ${instrument}`);
    const playing = [...parts.values()].filter((part) => {
      const top = momentsOf(part).map((moment) => Math.round(moment.at(-1)?.pitch ?? 0));
      return stepsOf(top).includes(wanted);
    });
    return [...new Set(playing.map(([first]) => first?.at.toFixed(1)))];
  };
  return hasCount(`voices with ${title}`, findStarts, voices);
}

/** Three notes in a row of each chord, one chord after the other. A chord is its letters, like `CEG`. */
export function playsArpeggios(...chords: readonly string[]): Check {
  return ({ after }) => {
    const line = momentsOf(after.notes).map((moment) =>
      moment.length === 1 ? moment.map(letterOf).join() : '-',
    );
    let from = 0;
    for (const chord of chords) {
      const at = line.findIndex((_letter, index) => {
        const three = line.slice(index, index + chord.length);
        return index >= from && three.toSorted().join('') === Array.from(chord).toSorted().join('');
      });
      if (at === -1) return `it does not play ${chord} one note after the other`;
      from = at + chord.length;
    }
    return undefined;
  };
}

/** The notes get louder from the first to the last. */
export const getsLouder: Check = ({ after: { notes } }) => {
  const change = (notes.at(-1)?.volume ?? 0) - (notes[0]?.volume ?? 0);
  return change >= 5 ? undefined : `its volume changes by ${change.toFixed(0)}`;
};
