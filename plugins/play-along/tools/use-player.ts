import type { PluginApi } from '@rbs/plugin-api';
import { useEffect, useState } from 'react';
import type { SoundClockService, SoundService } from '../../sound/services';
import { closePlayer, makePlayer, openSong, pause, releaseKeys } from '../player';
import type { Player, PlaySettings } from '../player';
import { hertzOfKey } from '../read-song';
import type { PracticeSong } from '../song';
import { readA4 } from './use-song';

/** Something that happened around the song that the status line tells. */
export type Notice = 'programPlays' | 'unplugged';

const NO_SONG: PracticeSong = { stack: '', notes: [], sounds: [], bars: [], startAt: 0, endAt: 0 };
const MILLISECONDS_PER_SECOND = 1000;

/** The player of the open tool. The view is drawn again whenever something it shows has changed. */
export function usePlayer(api: PluginApi, settings: PlaySettings): Player {
  const [, setChanges] = useState(0);
  const [player] = useState(() => {
    const parts = {
      sound: api.services.get<SoundService>('sound'),
      clock: api.services.get<SoundClockService>('sound.clock'),
      pageTime: () => performance.now() / MILLISECONDS_PER_SECOND,
      hertzOfKey: (key: number) => hertzOfKey(key, readA4(api)),
      tellChange: () => {
        setChanges((count) => count + 1);
      },
    };
    return makePlayer(parts, NO_SONG, settings);
  });
  useEffect(
    () => () => {
      closePlayer(player);
    },
    [player],
  );
  return player;
}

/** Pauses the song when the program plays or the page is hidden, stops it when another project opens, and lets go of every key when the window loses the keyboard, as no key-up reaches it then. */
export function useInterruptions(
  api: PluginApi,
  player: Player,
  tell: (notice: Notice | undefined) => void,
): void {
  useEffect(() => {
    const letGo = () => {
      releaseKeys(player, '');
    };
    const pauseWhenHidden = () => {
      if (document.hidden) pause(player);
    };
    const reopen = () => {
      tell(undefined);
      openSong(player, player.practice.song);
    };
    window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', pauseWhenHidden);
    const stops = [
      api.messages.on('program.opened', reopen),
      api.messages.on('app.projectReplaced', reopen),
      api.messages.on('run.started', () => {
        if (player.status === 'playing') tell('programPlays');
        pause(player);
      }),
    ];
    return () => {
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      for (const stop of stops) stop();
    };
  }, [api, player]);
}
