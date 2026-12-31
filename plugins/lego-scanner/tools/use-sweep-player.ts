import { useToolPlayer } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../../music/services';
import type { PreviewStep, SoundService } from '../../sound/services';
import type { GridNote } from '../grid-notes';
import type { Row } from '../write-blocks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'lego-scanner';
const PREVIEW_VOLUME = 50;
// A column is a 1/8 note, half a quarter note.
const QUARTERS_PER_COLUMN = 0.5;

/** How many seconds one column lasts at the project's tempo. */
export function columnSeconds(api: PluginApi): number {
  return api.services.get<MusicTempoService>('music.tempo').secondsOf(QUARTERS_PER_COLUMN);
}

// One row's sound for this long: a drum's hit or a pitch's note.
function rowSound(api: PluginApi, row: Row, seconds: number): Omit<PreviewStep, 'seconds'> {
  const played = { channel: PREVIEW_CHANNEL, length: seconds, volume: PREVIEW_VOLUME };
  if ('drum' in row) return { notes: [], hits: [{ ...played, instrument: `drums.${row.drum}` }] };
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const hz = pitches.hertzOfSemitones(pitches.semitonesOf(row) ?? 0);
  return { notes: [{ ...played, instrument: PREVIEW_INSTRUMENT, hz }], hits: [] };
}

/** What the player plays: the grid's notes, its rows and how many columns it has. */
type Sweep = { notes: readonly GridNote[]; rows: readonly Row[]; columnCount: number };

// Each note sounds when the sweep reaches its first column, for all its columns.
function sweepSteps(api: PluginApi, { notes, rows, columnCount }: Sweep): PreviewStep[] {
  const seconds = columnSeconds(api);
  return Array.from({ length: columnCount }, (_unused, column) => {
    const sounds = notes
      .filter((note) => note.start === column)
      .flatMap((note) => {
        const row = rows[note.row];
        return row === undefined ? [] : [rowSound(api, row, note.length * seconds)];
      });
    return {
      seconds,
      notes: sounds.flatMap((sound) => sound.notes),
      hits: sounds.flatMap((sound) => sound.hits),
    };
  });
}

/** Plays the grid column by column as a preview on the sound clock, and says which column sounds now. */
export function useSweepPlayer(api: PluginApi) {
  const { isPlaying, step, play, stop } = useToolPlayer();
  return {
    isPlaying,
    playingColumn: step,
    play: (sweep: Sweep) => {
      const steps = sweepSteps(api, sweep);
      play((showStep) => api.services.get<SoundService>('sound').playPreview(steps, showStep));
    },
    stop,
  };
}
