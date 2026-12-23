import {
  addFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { findHelperStarts } from './beat-hooks';
import { continueStretch, secondsAt } from './beat-time';
import musicMemory from './memory';
import type { PlannedNote, TempoStretch } from './memory';
import type { Player } from './player';
import { meterOf } from './thread-state';

// A staccato note keeps its short sound; any other note keeps how much longer than the note it sounds (a slur's extra).
function fittedSoundLength(note: PlannedNote, seconds: number): number {
  const extra = note.soundLength - (note.end - note.start);
  return extra < 0 ? Math.min(note.soundLength, seconds) : seconds + extra;
}

function fitNote(
  player: Player,
  note: PlannedNote,
  place: { before: Fraction; after: Fraction },
  stretch: TempoStretch,
): PlannedNote {
  const thread = player.ctx.memory(musicMemory);
  const start = secondsAt(stretch, place.before);
  // A `note-seconds` has no note value to fit, so it keeps its seconds.
  const end =
    note.noteValue.top === 0 ? start + (note.end - note.start) : secondsAt(stretch, place.after);
  const scale = note.end === note.start ? 1 : (end - start) / (note.end - note.start);
  const meter = meterOf(player.settings, thread);
  return {
    ...note,
    start,
    end,
    soundLength: fittedSoundLength(note, end - start),
    wholeNotesBefore: place.before,
    noteValue: subtractFractions(place.after, place.before),
    neighbour:
      note.neighbour === null
        ? null
        : { ...note.neighbour, seconds: note.neighbour.seconds * scale },
    helperStarts: findHelperStarts(player.ctx, thread, { stretch, ...place, meter }),
    moves: note.moves.map((moves) => ({
      ...moves,
      start: start + (moves.start - note.start) * scale,
      end: start + (moves.end - note.start) * scale,
    })),
  };
}

/** Fits the notes a `tuplet` collected into `total` whole notes from `startPlace`, each keeping its share. */
export function fitTuplet(
  player: Player,
  notes: readonly PlannedNote[],
  startPlace: Fraction,
  total: Fraction,
): PlannedNote[] {
  const sum = notes.reduce(
    (sofar, note) => addFractions(sofar, note.noteValue),
    makeFraction(0, 1),
  );
  if (sum.top === 0) return [...notes];
  const scale = divideFractions(total, sum);
  let stretch = player.ctx.memory(musicMemory).stretch;
  let seconds = notes[0]?.start ?? 0;
  return notes.map((note) => {
    const offset = subtractFractions(note.wholeNotesBefore, startPlace);
    const before = addFractions(startPlace, multiplyFractions(offset, scale));
    const after = addFractions(before, multiplyFractions(note.noteValue, scale));
    // Each note keeps its own tempo and starts where the one before it ends.
    stretch = continueStretch(stretch, { seconds, wholeNotes: before, bpm: note.bpm });
    const fitted = fitNote(player, note, { before, after }, stretch);
    seconds = fitted.end;
    return fitted;
  });
}
