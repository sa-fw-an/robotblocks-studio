import { addFractions, fractionToNumber, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction, Project } from '@rbs/plugin-api';
import type { HeardNote } from './services';

// A wait is written to the nearest sixteenth note, so the rest is plain to read.
const NEAREST_BOTTOM = 16;

type TimedNote = Pick<HeardNote, 'start' | 'value' | 'at' | 'seconds'>;

function laterPlace(first: Fraction, second: Fraction): Fraction {
  return fractionToNumber(first) > fractionToNumber(second) ? first : second;
}

const NO_WAIT = makeFraction(0, 1);

/** Counts how long a thread waits in seconds, which moves the time but not the place in the music. Call it with each note the thread plays, in order: it gives the whole notes of rest its waits add before that note. A project with no `wait` block has none, whatever else its threads stop for. */
export function makeWaitCounter(
  project: Project,
  startedAt: number,
): (note: TimedNote) => Fraction {
  if (!Object.values(project.blocks).some(({ name }) => name === 'logic.wait')) {
    return () => NO_WAIT;
  }
  let end = { at: startedAt, place: NO_WAIT };
  let secondsPerWhole: number | undefined;
  // Kept exact and rounded only when given, so many short waits don't add up their rounding.
  let waited = 0;
  return ({ start, value, at, seconds }) => {
    // A note from `note-seconds` has no value, so it goes at the speed of the note before.
    const own = value.top === 0 ? secondsPerWhole : seconds / fractionToNumber(value);
    const before = secondsPerWhole ?? own;
    if (own !== undefined && before !== undefined) {
      const beats = Math.max(0, fractionToNumber(subtractFractions(start, end.place)));
      // Rests between the notes may be at either speed, so only time past the slower one is a wait.
      const silence = at - end.at - beats * Math.max(own, before);
      waited += Math.max(0, silence) / before;
    }
    secondsPerWhole = own;
    end = {
      at: Math.max(end.at, at + seconds),
      place: laterPlace(end.place, addFractions(start, value)),
    };
    return makeFraction(Math.round(waited * NEAREST_BOTTOM), NEAREST_BOTTOM);
  };
}
