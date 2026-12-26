import type { BarRange } from './cut-song';
import type { NoteResults } from './judge';
import { barAt } from './song';
import type { PracticeSong } from './song';

/** How one go went, in the words the tool shows: only what was played, and what to play again. */
export type Summary = {
  // How many notes came by, and how many of them were played.
  noteCount: number;
  playedCount: number;
  // Whether every note of the song came by, and not only those before Stop.
  isWhole: boolean;
  // Whether any key was pressed, so somebody who only listened is told so.
  hasPresses: boolean;
  // Of the notes played, how many were right on the beat.
  onBeatCount: number;
  // Set when most notes were played a little to one side of the beat.
  leaning: 'early' | 'late' | undefined;
  // Bars with a note that went by, or that the song waited a while for. The first few only, so practising stays short.
  barsAgain: BarRange[];
};

type Go = { song: PracticeSong; results: NoteResults; hasPresses: boolean };

const ON_BEAT_SECONDS = 0.08;
// Half the notes at least must lean the same way before the tool says so.
const LEANING_SHARE = 0.5;
const FEWEST_TO_LEAN = 4;
// A key that took this long to find is worth another go.
const LONG_WAIT_SECONDS = 2;
const MOST_RANGES = 4;

function joinBars(numbers: readonly number[]): BarRange[] {
  const ranges: BarRange[] = [];
  for (const number of numbers) {
    const last = ranges.at(-1);
    if (last !== undefined && number <= last.last + 1) last.last = number;
    else ranges.push({ first: number, last: number });
  }
  return ranges;
}

function leaningOf(lates: readonly number[]): Summary['leaning'] {
  if (lates.length < FEWEST_TO_LEAN) return undefined;
  const early = lates.filter((late) => late < -ON_BEAT_SECONDS).length;
  const late = lates.filter((each) => each > ON_BEAT_SECONDS).length;
  if (early / lates.length >= LEANING_SHARE) return 'early';
  return late / lates.length >= LEANING_SHARE ? 'late' : undefined;
}

/** Adds up one go. Notes that never came by, after Stop, don't count. */
export function summarize({ song, results, hasPresses }: Go): Summary {
  const lates: number[] = [];
  const barsAgain: number[] = [];
  let noteCount = 0;
  song.notes.forEach((note, index) => {
    const result = results[index];
    if (result === undefined) return;
    noteCount += 1;
    if (result.kind === 'played') lates.push(result.late);
    const isFine = result.kind === 'played' && result.late < LONG_WAIT_SECONDS;
    const bar = barAt(song.bars, note.at);
    if (!isFine && bar !== undefined) barsAgain.push(bar.number);
  });
  return {
    noteCount,
    hasPresses,
    playedCount: lates.length,
    isWhole: noteCount === song.notes.length,
    onBeatCount: lates.filter((late) => Math.abs(late) <= ON_BEAT_SECONDS).length,
    leaning: leaningOf(lates),
    // With no note played yet, the whole song is the thing to try, not some bars.
    barsAgain: lates.length === 0 ? [] : joinBars(barsAgain).slice(0, MOST_RANGES),
  };
}
