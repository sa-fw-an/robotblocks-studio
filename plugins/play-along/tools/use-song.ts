import { fractionToNumber } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { useEffect, useState } from 'react';
import type { MusicSettingsService } from '../../music/services';
import type { ScoreService } from '../../score/services';
import type { BarStart } from '../bars';
import { readSong } from '../read-song';
import type { Song } from '../song';

/** A song with `forever` is cut here, as the exporters cut it. */
export const LONGEST_SECONDS = 600;
const QUARTERS_PER_WHOLE = 4;
const SECONDS_PER_MINUTE = 60;
// Edits come in bursts, like a drag, so the song is read again once they rest.
const REST_MILLISECONDS = 400;

/** The project's A4 in hertz. */
export function readA4(api: PluginApi): number {
  return api.services.get<MusicSettingsService>('music.settings').startingMusic().a4;
}

// Plays the project silently and reads what it played.
async function renderSong(api: PluginApi): Promise<Song> {
  const project = api.program.read();
  const { meter, tempo, a4 } = api.services
    .get<MusicSettingsService>('music.settings')
    .startingMusic();
  const score = api.services.find<ScoreService>('score');
  const render = await api.engine.renderHeadless(project, { maxTime: LONGEST_SECONDS });
  const barStartOf = (stack: string): BarStart => {
    const pickup = score?.pickupOf(project, stack);
    const barLength = meter.beatsPerBar * fractionToNumber(meter.beatValue);
    return {
      meter: { beats: meter.beatsPerBar, barLength },
      secondsPerWhole: (QUARTERS_PER_WHOLE * SECONDS_PER_MINUTE) / tempo,
      pickup: pickup === undefined ? 0 : fractionToNumber(pickup),
    };
  };
  return readSong(render, { a4, barStartOf });
}

/** The project's song, read when the tool opens and again after each change. While `isBusy`, as in the middle of a song, a change waits. `isOutdated` is true until the newest project is read. */
export function useSong(api: PluginApi, isBusy: boolean) {
  const [song, setSong] = useState<Song>();
  const [changes, setChanges] = useState(1);
  const [readChanges, setReadChanges] = useState(0);
  useEffect(() => {
    const countChange = () => {
      setChanges((count) => count + 1);
    };
    const stops = ['program.changed', 'program.opened', 'app.projectReplaced'].map((name) =>
      api.messages.on(name, countChange),
    );
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  const isOutdated = changes !== readChanges;
  useEffect(() => {
    if (isBusy || !isOutdated) return;
    // A newer change, or closing the tool, makes this reading too late to use.
    let isLatest = true;
    const timer = setTimeout(
      () => {
        void renderSong(api).then((read) => {
          if (!isLatest) return;
          setSong(read);
          setReadChanges(changes);
        });
      },
      readChanges === 0 ? 0 : REST_MILLISECONDS,
    );
    return () => {
      isLatest = false;
      clearTimeout(timer);
    };
  }, [api, changes, readChanges, isBusy, isOutdated]);
  return { song, isOutdated };
}
