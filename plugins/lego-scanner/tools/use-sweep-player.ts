import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import type { GridNote } from '../grid-notes';
import type { Pitch } from '../write-blocks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'lego-scanner';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
const COLUMNS_PER_QUARTER_NOTE = 2;
const MILLISECONDS_PER_SECOND = 1000;

/** How long one column lasts: a 1/8 note at the project's tempo, which counts quarter notes a minute (07 §7). */
export function columnSeconds(api: PluginApi): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return SECONDS_PER_MINUTE / tempo / COLUMNS_PER_QUARTER_NOTE;
}

function playNote(api: PluginApi, pitch: Pitch, seconds: number): void {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: pitches.hertzOfSemitones(pitches.semitonesOf(pitch) ?? 0),
    length: seconds,
    volume: PREVIEW_VOLUME,
  });
}

// Each note sounds when the sweep reaches its first column, for all its columns.
function playNotesStartingAt(
  api: PluginApi,
  sweep: { notes: readonly GridNote[]; pitches: readonly Pitch[]; seconds: number },
  column: number,
): void {
  for (const note of sweep.notes) {
    const pitch = sweep.pitches[note.row];
    if (note.start === column && pitch !== undefined) {
      playNote(api, pitch, note.length * sweep.seconds);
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
  const play = (notes: readonly GridNote[], pitches: readonly Pitch[], columnCount: number) => {
    stop();
    const sweep = { notes, pitches, seconds: columnSeconds(api) };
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
