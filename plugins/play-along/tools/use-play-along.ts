import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { MusicKeyService } from '../../music/services';
import { cutSong } from '../cut-song';
import type { BarRange } from '../cut-song';
import { openSong, play } from '../player';
import { readSettings } from '../saved-settings';
import { wholePart } from '../song';
import type { PracticeSong } from '../song';
import { useMidiPiano } from './use-midi-piano';
import { useInterruptions, usePlayer } from './use-player';
import type { Notice } from './use-player';
import { useSong } from './use-song';

// Names each key as the project's key spells it, once, as a picture asks for the same few names on every frame.
function useKeyNames(api: PluginApi): (key: number) => string {
  const musicKey = api.services.get<MusicKeyService>('music.key');
  const spelling = useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  return useMemo(() => {
    const names = new Map<number, string>();
    return (key) => {
      const name = names.get(key) ?? musicKey.pitchWordsInProjectKey(key);
      names.set(key, name);
      return name;
    };
  }, [musicKey, spelling]);
}

/** Everything the tool does: the song read from the project, the part chosen, and what each button starts. */
export function usePlayAlong({ api, toolWindow }: ToolProps) {
  const root = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<Notice>();
  const [settings] = useState(() => readSettings(toolWindow.saved));
  const player = usePlayer(api, settings);
  useInterruptions(api, player, setNotice);
  const midi = useMidiPiano(player, () => {
    setNotice('unplugged');
  });
  const isBusy = player.status !== 'ready' && player.status !== 'done';
  const { song, isOutdated } = useSong(api, isBusy);
  const [chosenStack, setChosenStack] = useState('');
  // A part taken out of the project gives its place to the first one.
  const part = song?.parts.find(({ stack }) => stack === chosenStack) ?? song?.parts[0];
  const whole = useMemo(
    () => (song === undefined || part === undefined ? undefined : wholePart(song, part)),
    [song, part],
  );
  useEffect(() => {
    if (whole !== undefined) openSong(player, whole);
  }, [player, whole]);
  const start = () => {
    setNotice(undefined);
    // Two songs at once help nobody, so the program stops first.
    if (api.engine.status() !== 'stopped') api.tools.stop();
    // The letter keys play only while the tool has the focus, and a button that turns off would lose it.
    root.current?.focus();
    void play(player);
  };
  const startSong = (next: PracticeSong) => {
    openSong(player, next);
    start();
  };
  return {
    ...{ root, player, midi, song, part, whole, isOutdated, notice, start, startSong },
    nameOf: useKeyNames(api),
    choosePart: setChosenStack,
    practiseBars: (ranges: BarRange[]) => {
      startSong(cutSong(player.practice.song, ranges));
    },
  };
}

export type PlayAlong = ReturnType<typeof usePlayAlong>;
