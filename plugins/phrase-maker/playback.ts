import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { SoundService } from '../sound/services';
import { hertzOfRow } from './grid';
import type { Grid, GridColumn, GridRow } from './grid';

// The preview plays at the project's tempo, in quarter notes a minute.
const BEATS_PER_WHOLE_NOTE = 4;
const SECONDS_PER_MINUTE = 60;
const VOLUME = 50;
const CHANNEL = 'phrase-maker';
const MILLISECONDS_PER_SECOND = 1000;

/** What the preview plays with: the sound service, music's reader for the pitch rows' names, and the instrument for the pitch rows, by full name. */
export type Voice = { sound: SoundService; pitches: MusicPitchesService; instrument: string };

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

/** How many seconds a note of this value lasts in the preview at this tempo. */
export function secondsOf(value: Fraction, bpm: number): number {
  return (fractionToNumber(value) * BEATS_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / bpm;
}

/** Plays one row's sound now, for this long. */
export function playRow(voice: Voice, row: GridRow, seconds: number): void {
  const { sound, pitches } = voice;
  if (row.kind === 'drum') {
    sound.hitNow({
      channel: CHANNEL,
      instrument: `drums.${row.drum}`,
      length: seconds,
      volume: VOLUME,
    });
    return;
  }
  const hz = hertzOfRow(row, pitches);
  if (hz === undefined) return;
  const { instrument } = voice;
  sound.playNow({ channel: CHANNEL, instrument, hz, length: seconds, volume: VOLUME });
}

/** When each column starts, in seconds from the first one, and last of all when the last one ends. */
function columnTimes(grid: Grid, bpm: number): number[] {
  const times = [0];
  for (const column of grid.columns) {
    times.push((times.at(-1) ?? 0) + secondsOf(column.value, bpm));
  }
  return times;
}

function playColumn(voice: Voice, grid: Grid, column: GridColumn, bpm: number): void {
  const seconds = secondsOf(column.value, bpm);
  for (const row of column.marked) {
    const found = grid.rows[row];
    if (found !== undefined) playRow(voice, found, seconds);
  }
}

// A page timer is fine here: it is a preview in the tool, not program timing.
/** Plays every column in turn at the tempo, telling `showColumn` which one sounds, and undefined at the end. */
export function playGrid(
  grid: Grid,
  voice: Voice,
  bpm: number,
  showColumn: (column: number | undefined) => void,
): Playing {
  const times = columnTimes(grid, bpm);
  const timers = grid.columns.map((column, index) =>
    setTimeout(
      () => {
        showColumn(index);
        playColumn(voice, grid, column, bpm);
      },
      (times[index] ?? 0) * MILLISECONDS_PER_SECOND,
    ),
  );
  const end = setTimeout(
    () => {
      showColumn(undefined);
    },
    (times.at(-1) ?? 0) * MILLISECONDS_PER_SECOND,
  );
  return {
    stop() {
      for (const timer of [...timers, end]) clearTimeout(timer);
      showColumn(undefined);
    },
  };
}
