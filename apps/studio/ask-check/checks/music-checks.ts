import type { Check } from '../ask-types';
import type { HeardNote, Played } from '../play-project';

const QUARTERS_IN_WHOLE = 4;
const SECONDS_IN_MINUTE = 60;
// Notes a blink apart start together, as people hear them.
const TOGETHER_SECONDS = 0.03;
const BASS_BELOW_SEMITONES = 5;
const LEAST_BASS_NOTES = 4;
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

function middleOf(numbers: readonly number[]): number | undefined {
  return numbers.toSorted((first, second) => first - second)[Math.floor(numbers.length / 2)];
}

function endOf({ notes, hits }: Played): number {
  return Math.max(0, ...notes.map(({ at, length }) => at + length), ...hits.map(({ at }) => at));
}

/** The speed in quarter notes a minute, however the program sets it, or nothing when no note plays. */
export function tempoOf({ wholeNoteSeconds }: Played): number | undefined {
  const whole = middleOf(wholeNoteSeconds);
  return whole && (SECONDS_IN_MINUTE * QUARTERS_IN_WHOLE) / whole;
}

function letterOf({ pitch }: HeardNote): string {
  return LETTERS[((Math.round(pitch) % 12) + 12) % 12] ?? '';
}

function inOrder(notes: readonly HeardNote[]): HeardNote[] {
  return notes.toSorted((first, second) => first.at - second.at);
}

/** The top note at each moment a note starts: the tune, when chords or a bass play under it. */
function topLine(notes: readonly HeardNote[]): number[] {
  const line: HeardNote[] = [];
  for (const note of inOrder(notes)) {
    const last = line.at(-1);
    if (last === undefined || note.at - last.at > TOGETHER_SECONDS) line.push(note);
    else if (note.pitch > last.pitch) line[line.length - 1] = note;
  }
  return line.map(({ pitch }) => Math.round(pitch));
}

export function playsNotes(least: number): Check {
  return ({ after }) =>
    after.notes.length >= least
      ? undefined
      : `it plays ${after.notes.length} notes, not ${least} or more`;
}

/** Drums, any or one kind: the names count that hold one of these words. */
export function playsDrums(least: number, kind = /./): Check {
  return ({ after }) => {
    const count = after.hits.filter(({ drum }) => kind.test(drum)).length;
    return count >= least ? undefined : `it plays ${count} of the drums asked for, not ${least}`;
  };
}

export function hitsExactly(times: number): Check {
  return ({ after }) =>
    after.hits.length === times ? undefined : `it hits ${after.hits.length} times, not ${times}`;
}

export const playsNoNotes: Check = ({ after }) =>
  after.notes.length === 0 ? undefined : `it plays ${after.notes.length} notes too`;

export function hasMeter(meter: RegExp): Check {
  return ({ after }) =>
    after.meters.some((found) => meter.test(found))
      ? undefined
      : `its meter is not the one asked for: ${after.meters.join(', ')}`;
}

/** A long note then a short one, again and again, as swing makes them. */
export const swings: Check = ({ after: { notes } }) => {
  const lengths = inOrder(notes).map((note) => note.length);
  const pairs = lengths.filter((length, index) => {
    const ratio = length / (lengths[index + 1] ?? Infinity);
    return ratio > 1.2 && ratio < 3.2;
  });
  return pairs.length >= 4 ? undefined : 'it does not swing';
};

export const playsNoDrums: Check = ({ after }) =>
  after.hits.length === 0 ? undefined : `it still plays ${after.hits.length} drum hits`;

/** At least this many bars of 4/4, or as long. */
export function lastsBars(least: number): Check {
  return ({ after }) => {
    const whole = middleOf(after.wholeNoteSeconds);
    const bars = whole === undefined ? 0 : endOf(after) / whole;
    // The last note may be cut a little short, as staccato does.
    return bars >= least - 0.3 ? undefined : `it lasts ${bars.toFixed(1)} bars, not ${least}`;
  };
}

export function playsAtTempo(bpm: number): Check {
  return ({ after }) => {
    const tempo = tempoOf(after);
    if (tempo !== undefined && Math.abs(tempo / bpm - 1) <= TEMPO_SLACK) return undefined;
    return `its tempo is ${tempo?.toFixed(0) ?? 'nothing'}, not ${bpm}`;
  };
}

/** Three beats in a bar: a meter that says so, or a length that fits bars of three and not of four. */
export const playsInThree: Check = ({ after }) => {
  if (after.meters.some((meter) => /^(3|6|9|12)\//.test(meter))) return undefined;
  const whole = middleOf(after.wholeNoteSeconds) ?? Infinity;
  const quarters = Math.round((endOf(after) / whole) * QUARTERS_IN_WHOLE);
  if (quarters >= 6 && quarters % 3 === 0 && quarters % 4 !== 0) return undefined;
  return 'it is not in three';
};

/** A tune worth the name: several pitches and more than one note length. */
export const isRealTune: Check = ({ after }) => {
  const pitches = new Set(after.notes.map(({ pitch }) => Math.round(pitch))).size;
  const lengths = new Set(after.notes.map(({ length }) => length.toFixed(2))).size;
  if (pitches >= 5 && lengths >= 2) return undefined;
  return `it is no real tune: ${pitches} pitches and ${lengths} note lengths`;
};

/** Nearly all notes from this key, with its first note, the tonic, at the start or the end. */
export function isInKey(tonic: string, mode: 'major' | 'minor'): Check {
  return ({ after: { notes } }) => {
    const steps = notes.map(
      ({ pitch }) => (((Math.round(pitch) - LETTERS.indexOf(tonic)) % 12) + 12) % 12,
    );
    const scale = mode === 'major' ? MAJOR : MINOR;
    const share = steps.filter((step) => scale.includes(step)).length / notes.length;
    const line = inOrder(notes);
    const [first] = line;
    const last = line.at(-1);
    const isTonic = (note: HeardNote | undefined) =>
      note !== undefined && steps[notes.indexOf(note)] === 0;
    const lowestAt = (at: number | undefined) =>
      line.filter((note) => note.at === at).toSorted((low, high) => low.pitch - high.pitch)[0];
    const hasTonic = [first, last, lowestAt(first?.at), lowestAt(last?.at)].some(isTonic);
    if (!(share >= IN_KEY_SHARE)) {
      return `${Math.round(share * 100)}% of its notes are in ${tonic} ${mode}`;
    }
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
  if (withAnother.length > 0 && withAnother.length * 3 >= notes.length) return undefined;
  return 'its parts do not play together';
};

/** A part that sounds well below another at the same time. */
export const hasBass: Check = ({ after: { notes } }) => {
  const bass = notes.filter((low) =>
    notes.some(
      (high) =>
        high.pitch - low.pitch >= BASS_BELOW_SEMITONES &&
        high.at < low.at + low.length &&
        high.at + high.length > low.at,
    ),
  );
  if (bass.length >= LEAST_BASS_NOTES) return undefined;
  return `it has no bass under the tune: ${bass.length} low notes`;
};

export function playsInstrument(kind: RegExp): Check {
  return ({ after }) => {
    if (after.notes.some(({ instrument }) => kind.test(instrument))) return undefined;
    const heard = [...new Set(after.notes.map(({ instrument }) => instrument))].join(', ');
    return `it plays ${heard === '' ? 'nothing' : heard}, not the instrument asked for`;
  };
}

function intervalsOf(pitches: readonly number[]): string {
  const steps = pitches.slice(1).map((pitch, index) => pitch - (pitches[index] ?? 0));
  return `,${steps.join()},`;
}

/** Notes of one run on one instrument, for each. */
function partsOf(notes: readonly HeardNote[]): HeardNote[][] {
  const parts = Map.groupBy(notes, ({ thread, instrument }) => `${thread} ${instrument}`);
  return [...parts.values()];
}

/** Some part plays these steps, in semitones from its first note, in any key. With `voices`, that many parts do, each starting at another time. */
export function playsTune(title: string, fromFirst: readonly number[], voices = 1): Check {
  const wanted = intervalsOf(fromFirst);
  return ({ after: { notes } }) => {
    const parts = partsOf(notes).filter((part) => intervalsOf(topLine(part)).includes(wanted));
    const starts = new Set(parts.map(([first]) => first?.at.toFixed(1)));
    if (starts.size >= voices) return undefined;
    return `${title} is played by ${starts.size} voices, not ${voices}`;
  };
}

/** At least this many notes start at the same moment, this many times. */
export function playsChords(size: number, times: number): Check {
  return ({ after: { notes } }) => {
    const starts = [...new Set(notes.map(({ at }) => at.toFixed(2)))];
    const chords = starts.filter(
      (start) => notes.filter(({ at }) => at.toFixed(2) === start).length >= size,
    );
    return chords.length >= times ? undefined : `it plays ${chords.length} chords, not ${times}`;
  };
}

/** The notes get louder, or with `-1` softer, from the first few to the last few. */
export function changesVolume(direction: 1 | -1): Check {
  return ({ after: { notes } }) => {
    const [first] = notes;
    const last = notes.at(-1);
    const change = (last?.volume ?? 0) - (first?.volume ?? 0);
    return change * direction >= 5 ? undefined : `its volume changes by ${change.toFixed(0)}`;
  };
}

/** Notes that come back softer, again and again: an echo made of notes. */
export const repeatsSofter: Check = ({ after: { notes } }) => {
  const echoes = notes.filter((note) =>
    notes.some(
      (other) =>
        other.pitch === note.pitch && other.at > note.at && other.volume < note.volume * 0.85,
    ),
  );
  return echoes.length >= 3 ? undefined : 'no note comes back softer';
};

export function hasNote(letter: string): Check {
  return ({ after }) =>
    after.notes.some((note) => letterOf(note) === letter) ? undefined : `it plays no ${letter}`;
}

/** Three notes in a row of each chord, one chord after the other. A chord is its letters, like `C E G`. */
export function playsArpeggios(...chords: readonly string[]): Check {
  return ({ after }) => {
    const notes = inOrder(after.notes);
    let from = 0;
    for (const chord of chords) {
      const letters = chord.split(' ');
      const at = notes.findIndex((_note, index) => {
        const three = notes.slice(index, index + letters.length);
        const starts = new Set(three.map((note) => note.at.toFixed(2)));
        const isWhole = letters.every((letter) => three.some((note) => letterOf(note) === letter));
        return index >= from && isWhole && starts.size === letters.length;
      });
      if (at === -1) return `it does not play ${chord} one note after the other`;
      from = at + letters.length;
    }
    return undefined;
  };
}

/** Notes a third of a half, a quarter or an eighth note apart. */
export const playsTriplets: Check = ({ after }) => {
  const whole = middleOf(after.wholeNoteSeconds) ?? Infinity;
  const starts = [...new Set(after.notes.map(({ at }) => at))].toSorted((one, two) => one - two);
  const isNear = (value: number) => Math.abs(value - Math.round(value)) < 0.05;
  const steps = starts.slice(1).map((at, index) => (at - (starts[index] ?? 0)) / whole);
  const triplets = steps.filter(
    (step) => isNear(step * SMALLEST_TRIPLET) && !isNear((step * SMALLEST_TRIPLET) / 3),
  );
  return triplets.length >= 4 ? undefined : 'it plays no triplets';
};

/** One key of the piano sounds at two heights a hair apart, as in two tunings. */
export const playsTwoTunings: Check = ({ after: { notes } }) => {
  const isRetuned = notes.some((note) =>
    notes.some((other) => {
      const apart = Math.abs(note.pitch - other.pitch);
      return apart > 0.005 && apart < 0.4;
    }),
  );
  return isRetuned ? undefined : 'every note keeps one tuning';
};
