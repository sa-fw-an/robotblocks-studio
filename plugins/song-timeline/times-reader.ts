import type { PluginApi } from '@rbs/plugin-api';
import { readSongTimes } from './song-times';
import type { SongTimes } from './song-times';

/** Reads the song's times again after changes, one reading at a time. */
export type TimesReader = {
  /** Something changed: read again once the changes rest. */
  hearChange: () => void;
  /** Another project opened: the old times say nothing about it, so read at once. */
  startAgain: () => void;
  /** The program stopped playing: do the reading that waited for it. */
  hearStop: () => void;
  close: () => void;
};

// Edits come in bursts, like a drag of a number, so the song is read again once they rest.
const REST_MILLISECONDS = 400;

/** Makes a reader that hands over each new reading. While the program plays only the first reading is done, as a silent run could make the sound stutter. */
export function makeTimesReader(
  api: PluginApi,
  show: (times: SongTimes | undefined) => void,
): TimesReader {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let newest = 0;
  let hasRead = false;
  let isWaiting = false;
  const read = async () => {
    isWaiting = hasRead && api.engine.status() !== 'stopped';
    if (isWaiting) return;
    const number = newest;
    const times = await readSongTimes(api);
    // A newer change, or closing the tool, makes this reading too late to use.
    if (number !== newest) return;
    hasRead = true;
    show(times);
  };
  const readAfter = (milliseconds: number) => {
    clearTimeout(timer);
    newest += 1;
    timer = setTimeout(() => void read(), milliseconds);
  };
  return {
    hearChange() {
      readAfter(hasRead ? REST_MILLISECONDS : 0);
    },
    startAgain() {
      hasRead = false;
      show(undefined);
      readAfter(0);
    },
    hearStop() {
      if (isWaiting) readAfter(0);
    },
    close() {
      clearTimeout(timer);
      newest += 1;
    },
  };
}
