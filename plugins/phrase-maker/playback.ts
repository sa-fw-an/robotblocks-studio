import { fractionToNumber } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import { hertzOfRow } from './grid';
import type { Grid, GridColumn, GridRow } from './grid';

const QUARTERS_PER_WHOLE_NOTE = 4;
const VOLUME = 50;
const CHANNEL = 'phrase-maker';

/** What the preview plays with: the sound service, music's reader for the pitch rows' names, the project's tempo, and the instrument for the pitch rows, by full name. */
export type Voice = {
  sound: SoundService;
  pitches: MusicPitchesService;
  tempo: MusicTempoService;
  instrument: string;
};

// How many seconds a note of this value lasts in the preview.
function secondsOf(voice: Voice, value: Fraction): number {
  return voice.tempo.secondsOf(fractionToNumber(value) * QUARTERS_PER_WHOLE_NOTE);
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

/** Plays one row's sound now, for a note of this value. */
export function playRow(voice: Voice, row: GridRow, value: Fraction): void {
  const { notes, hits } = rowSound(voice, row, secondsOf(voice, value));
  for (const note of notes) voice.sound.playNow(note);
  for (const hit of hits) voice.sound.hitNow(hit);
}

function columnStep(voice: Voice, grid: Grid, column: GridColumn): PreviewStep {
  const seconds = secondsOf(voice, column.value);
  const rows = column.marked.flatMap((row) => grid.rows[row] ?? []);
  const sounds = rows.map((row) => rowSound(voice, row, seconds));
  return {
    seconds,
    notes: sounds.flatMap((sound) => sound.notes),
    hits: sounds.flatMap((sound) => sound.hits),
  };
}

/** Plays every column in turn at the project's tempo, telling `showColumn` which one sounds, and undefined at the end. Gives back its stop. */
export function playGrid(
  grid: Grid,
  voice: Voice,
  showColumn: (column: number | undefined) => void,
): () => void {
  const steps = grid.columns.map((column) => columnStep(voice, grid, column));
  return voice.sound.playPreview(steps, showColumn);
}
