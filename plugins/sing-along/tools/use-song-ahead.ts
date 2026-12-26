import { useEffect, useState } from 'react';
import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';
import { NO_SONG, readSongAhead } from '../notes-ahead';
import type { SongAhead } from '../notes-ahead';

// Edits come in bursts, as while typing, so the song is read once they rest this long.
const EDIT_REST_MILLISECONDS = 300;

// A program that edits itself as it runs would have the song read again all the time.
function isEditOfRun(message: SentMessage): boolean {
  return isPlainObject(message.data) && message.data.source === 'run';
}

/** The song of the open project, read ahead now and again after each edit; undefined until the first time is done. */
export function useSongAhead(api: PluginApi): SongAhead | undefined {
  const [song, setSong] = useState<SongAhead>();
  useEffect(() => {
    let reading = 0;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      reading += 1;
      const thisReading = reading;
      const next = await readSongAhead(api, api.program.read());
      // An edit since then started a newer reading.
      if (thisReading === reading) setSong(next);
    };
    const readSoon = () => {
      clearTimeout(waiting);
      waiting = setTimeout(() => void read(), EDIT_REST_MILLISECONDS);
    };
    void read();
    const stopListening = [
      api.messages.on('program.changed', (message) => {
        if (!isEditOfRun(message)) readSoon();
      }),
      api.messages.on('program.opened', () => {
        setSong(NO_SONG);
        readSoon();
      }),
      // What the program changed as it ran counts from its next run.
      api.messages.on('run.finished', readSoon),
      api.messages.on('run.stopped', readSoon),
    ];
    return () => {
      reading += 1;
      clearTimeout(waiting);
      for (const stop of stopListening) stop();
    };
  }, [api]);
  return song;
}
