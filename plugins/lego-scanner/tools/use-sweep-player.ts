import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import type { GridNote } from '../grid-notes';
import type { Row } from '../write-blocks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'lego-scanner';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
const COLUMNS_PER_QUARTER_NOTE = 2;
const MILLISECONDS_PER_SECOND = 1000;

/** How long one column lasts: a 1/8 note at the project's tempo, which counts quarter notes a minute. */
export function columnSeconds(api: PluginApi): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return SECONDS_PER_MINUTE / tempo / COLUMNS_PER_QUARTER_NOTE;
}

function playRow(api: PluginApi, row: Row, seconds: number): void {
  const sound = api.services.get<SoundService>('sound');
  const played = { channel: PREVIEW_CHANNEL, length: seconds, volume: PREVIEW_VOLUME };
  if ('drum' in row) {
    sound.hitNow({ ...played, instrument: `drums.${row.drum}` });
    return;
  }
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  sound.playNow({
    ...played,
    instrument: PREVIEW_INSTRUMENT,
    hz: pitches.hertzOfSemitones(pitches.semitonesOf(row) ?? 0),
  });
}

// Each note sounds when the sweep reaches its first column, for all its columns.
function playNotesStartingAt(
  api: PluginApi,
  sweep: { notes: readonly GridNote[]; rows: readonly Row[]; seconds: number },
  column: number,
): void {
  for (const note of sweep.notes) {
    const row = sweep.rows[note.row];
    if (note.start === column && row !== undefined) {
      playRow(api, row, note.length * sweep.seconds);
    }
  }
}

/** Plays the grid column by column with a page timer (a preview, not program time), and says which column sounds now. */
export function useSweepPlayer(api: PluginApi) {
  const [playingColumn, setPlayingColumn] = useState<number | undefined>(undefined);
  const ticker = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = () => {
    clearInterval(ticker.current);
    ticker.current = undefined;
    setPlayingColumn(undefined);
  };
  useEffect(() => stop, []);

  // The first column sounds at once, then one more each tick; the tick after the last column stops.
  const play = (notes: readonly GridNote[], rows: readonly Row[], columnCount: number) => {
    stop();
    const sweep = { notes, rows, seconds: columnSeconds(api) };
    let column = 0;
    const tick = () => {
      if (column === columnCount) {
        stop();
        return;
      }
      setPlayingColumn(column);
      playNotesStartingAt(api, sweep, column);
      column += 1;
    };
    tick();
    ticker.current = setInterval(tick, sweep.seconds * MILLISECONDS_PER_SECOND);
  };

  return { playingColumn, play, stop };
}
