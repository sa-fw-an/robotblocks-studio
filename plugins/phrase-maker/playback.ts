import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { hertzOfRow } from './grid';
import type { Grid, GridColumn, GridRow } from './grid';

// The preview plays at the music plugin's starting tempo, 90 quarter notes a minute, with its default instrument.
const BEATS_PER_MINUTE = 90;
const BEATS_PER_WHOLE_NOTE = 4;
const SECONDS_PER_WHOLE_NOTE = (BEATS_PER_WHOLE_NOTE * 60) / BEATS_PER_MINUTE;
const INSTRUMENT = 'sound.electronic-synth';
const VOLUME = 50;
const CHANNEL = 'phrase-maker';
const MILLISECONDS = 1000;

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

/** How many seconds a note of this value lasts in the preview. */
export function secondsOf(value: Fraction): number {
  return fractionToNumber(value) * SECONDS_PER_WHOLE_NOTE;
}

/** Plays one row's sound now, for this long. */
export function playRow(sound: SoundService, row: GridRow, seconds: number): void {
  if (row.kind === 'drum') {
    sound.hitNow({
      channel: CHANNEL,
      instrument: `drums.${row.drum}`,
      length: seconds,
      volume: VOLUME,
    });
    return;
  }
  const hz = hertzOfRow(row);
  if (hz === undefined) return;
  sound.playNow({ channel: CHANNEL, instrument: INSTRUMENT, hz, length: seconds, volume: VOLUME });
}

/** When each column starts, in seconds from the first one, and last of all when the last one ends. */
function columnTimes(grid: Grid): number[] {
  const times = [0];
  for (const column of grid.columns) times.push((times.at(-1) ?? 0) + secondsOf(column.value));
  return times;
}

function playColumn(sound: SoundService, grid: Grid, column: GridColumn): void {
  const seconds = secondsOf(column.value);
  for (const row of column.marked) {
    const found = grid.rows[row];
    if (found !== undefined) playRow(sound, found, seconds);
  }
}

// A page timer is fine here: it is a preview in the tool, not program timing (13 §5).
/** Plays every column in turn, telling `showColumn` which one sounds, and undefined at the end. */
export function playGrid(
  grid: Grid,
  sound: SoundService,
  showColumn: (column: number | undefined) => void,
): Playing {
  const times = columnTimes(grid);
  const timers = grid.columns.map((column, index) =>
    setTimeout(
      () => {
        showColumn(index);
        playColumn(sound, grid, column);
      },
      (times[index] ?? 0) * MILLISECONDS,
    ),
  );
  const end = setTimeout(
    () => {
      showColumn(undefined);
    },
    (times.at(-1) ?? 0) * MILLISECONDS,
  );
  return {
    stop() {
      for (const timer of [...timers, end]) clearTimeout(timer);
      showColumn(undefined);
    },
  };
}
