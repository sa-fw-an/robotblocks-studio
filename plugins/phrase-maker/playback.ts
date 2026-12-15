import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import { hertzOfRow } from './grid';
import type { Grid, GridColumn, GridRow } from './grid';

// The preview plays at the project's tempo, in quarter notes a minute.
const BEATS_PER_WHOLE_NOTE = 4;
const SECONDS_PER_MINUTE = 60;
const VOLUME = 50;
const CHANNEL = 'phrase-maker';

/** What the preview plays with: the sound service, music's reader for the pitch rows' names, and the instrument for the pitch rows, by full name. */
export type Voice = { sound: SoundService; pitches: MusicPitchesService; instrument: string };

/** A preview that is playing. `stop` ends it early. */
export type Playing = { stop(): void };

/** How many seconds a note of this value lasts in the preview at this tempo. */
export function secondsOf(value: Fraction, bpm: number): number {
  return (fractionToNumber(value) * BEATS_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / bpm;
}

// One row's sound for this long: a drum's hit or a pitch row's note. A pitch music can't read is quiet.
function rowSound(voice: Voice, row: GridRow, seconds: number): Omit<PreviewStep, 'seconds'> {
  const played = { channel: CHANNEL, length: seconds, volume: VOLUME };
  if (row.kind === 'drum')
    return { notes: [], hits: [{ ...played, instrument: `drums.${row.drum}` }] };
  const hz = hertzOfRow(row, voice.pitches);
  if (hz === undefined) return { notes: [], hits: [] };
  return { notes: [{ ...played, instrument: voice.instrument, hz }], hits: [] };
}

/** Plays one row's sound now, for this long. */
export function playRow(voice: Voice, row: GridRow, seconds: number): void {
  const { notes, hits } = rowSound(voice, row, seconds);
  for (const note of notes) voice.sound.playNow(note);
  for (const hit of hits) voice.sound.hitNow(hit);
}

function columnStep(voice: Voice, grid: Grid, column: GridColumn, bpm: number): PreviewStep {
  const seconds = secondsOf(column.value, bpm);
  const rows = column.marked.flatMap((row) => grid.rows[row] ?? []);
  const sounds = rows.map((row) => rowSound(voice, row, seconds));
  return {
    seconds,
    notes: sounds.flatMap((sound) => sound.notes),
    hits: sounds.flatMap((sound) => sound.hits),
  };
}

/** Plays every column in turn at the tempo, telling `showColumn` which one sounds, and undefined at the end. */
export function playGrid(
  grid: Grid,
  voice: Voice,
  bpm: number,
  showColumn: (column: number | undefined) => void,
): Playing {
  const steps = grid.columns.map((column) => columnStep(voice, grid, column, bpm));
  return { stop: voice.sound.playPreview(steps, showColumn) };
}
