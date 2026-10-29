import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { cellStarts } from './rulers';
import type { Ruler } from './rulers';

// The preview plays at the project's tempo, in quarter notes a minute: 4 of them make a whole note.
const QUARTER_NOTES_PER_WHOLE_NOTE = 4;
const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
const VOLUME = 50;
const CHANNEL = 'rhythm-maker';

/** Something the preview does at a moment, in seconds from its start. */
type Moment = { seconds: number; happen: () => void };

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

function secondsPerWholeNote(bpm: number): number {
  return (QUARTER_NOTES_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / bpm;
}

/** How many seconds a piece of this length lasts in the preview at this tempo. */
export function secondsOf(value: Fraction, bpm: number): number {
  return fractionToNumber(value) * secondsPerWholeNote(bpm);
}

/** How many whole notes fit in this many seconds of the preview at this tempo. */
export function wholeNotesIn(seconds: number, bpm: number): number {
  return seconds / secondsPerWholeNote(bpm);
}

/** Plays the drum once now, for this long. */
export function hitDrum(sound: SoundService, drum: string, seconds: number): void {
  sound.hitNow({ channel: CHANNEL, instrument: `drums.${drum}`, length: seconds, volume: VOLUME });
}

// Each piece lights up and plays its drum unless it is a rest; the end puts the light out.
function rulerMoments(
  sound: SoundService,
  ruler: Ruler,
  bpm: number,
  showPiece: (piece: number | undefined) => void,
): Moment[] {
  const starts = cellStarts(ruler).map((start) => secondsOf(start, bpm));
  const moments = ruler.cells.map((cell, index) => ({
    seconds: starts[index] ?? 0,
    happen: () => {
      showPiece(index);
      if (!cell.isRest) hitDrum(sound, ruler.drum, secondsOf(cell.value, bpm));
    },
  }));
  const end = {
    seconds: starts.at(-1) ?? 0,
    happen: () => {
      showPiece(undefined);
    },
  };
  return [...moments, end];
}

// A page timer is fine here: it is a preview in the tool, not program timing (13 §5).
/** Plays these rulers together from their start, at the tempo. `showPiece` tells which piece of which ruler sounds now. */
export function playRulers(
  sound: SoundService,
  bpm: number,
  rulers: readonly { index: number; ruler: Ruler }[],
  showPiece: (ruler: number, piece: number | undefined) => void,
): Playing {
  const moments = rulers.flatMap(({ index, ruler }) =>
    rulerMoments(sound, ruler, bpm, (piece) => {
      showPiece(index, piece);
    }),
  );
  const timers = moments.map((moment) =>
    setTimeout(moment.happen, moment.seconds * MILLISECONDS_PER_SECOND),
  );
  return {
    stop() {
      for (const timer of timers) clearTimeout(timer);
      for (const { index } of rulers) showPiece(index, undefined);
    },
  };
}
