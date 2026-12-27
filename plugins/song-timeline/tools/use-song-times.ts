import type { PluginApi } from '@rbs/plugin-api';
import { useEffect, useState } from 'react';
import type { SongTimes } from '../song-times';
import { makeTimesReader } from '../times-reader';

/** The song's times, read again after each change. Undefined until a project's first reading is done. */
export function useSongTimes(api: PluginApi): SongTimes | undefined {
  const [times, setTimes] = useState<SongTimes>();
  useEffect(() => {
    const reader = makeTimesReader(api, setTimes);
    reader.startAgain();
    const hear = (names: string[], listener: () => void) =>
      names.map((name) => api.messages.on(name, listener));
    const stops = [
      ...hear(['program.changed'], reader.hearChange),
      ...hear(['program.opened', 'app.projectReplaced'], reader.startAgain),
      ...hear(['run.finished', 'run.stopped'], reader.hearStop),
    ];
    return () => {
      reader.close();
      for (const stop of stops) stop();
    };
  }, [api]);
  return times;
}
