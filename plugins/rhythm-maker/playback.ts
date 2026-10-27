import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { cellStarts } from './rulers';
import type { Ruler } from './rulers';

// The preview plays at the music plugin's starting tempo: 90 quarter notes a minute.
const QUARTER_NOTES_PER_MINUTE = 90;
const SECONDS_PER_WHOLE_NOTE = (4 * 60) / QUARTER_NOTES_PER_MINUTE;
const MILLISECONDS_PER_SECOND = 1000;
const VOLUME = 50;
const CHANNEL = 'rhythm-maker';

/** Something the preview does at a moment, in seconds from its start. */
type Moment = { seconds: number; happen: () => void };

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

/** How many seconds a piece of this length lasts in the preview. */
export function secondsOf(value: Fraction): number {
  return fractionToNumber(value) * SECONDS_PER_WHOLE_NOTE;
}

/** How many whole notes fit in this many seconds of the preview. */
export function wholeNotesIn(seconds: number): number {
  return seconds / SECONDS_PER_WHOLE_NOTE;
}

/** Plays the drum once now, for this long. */
export function hitDrum(sound: SoundService, drum: string, seconds: number): void {
  sound.hitNow({ channel: CHANNEL, instrument: `drums.${drum}`, length: seconds, volume: VOLUME });
}

// Each piece lights up and plays its drum unless it is a rest; the end puts the light out.
function rulerMoments(
  sound: SoundService,
  ruler: Ruler,
  showPiece: (piece: number | undefined) => void,
): Moment[] {
  const starts = cellStarts(ruler).map(secondsOf);
  const moments = ruler.cells.map((cell, index) => ({
    seconds: starts[index] ?? 0,
    happen: () => {
      showPiece(index);
      if (!cell.isRest) hitDrum(sound, ruler.drum, secondsOf(cell.value));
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
/** Plays these rulers together from their start. `showPiece` tells which piece of which ruler sounds now. */
export function playRulers(
  sound: SoundService,
  rulers: readonly { index: number; ruler: Ruler }[],
  showPiece: (ruler: number, piece: number | undefined) => void,
): Playing {
  const moments = rulers.flatMap(({ index, ruler }) =>
    rulerMoments(sound, ruler, (piece) => {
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
