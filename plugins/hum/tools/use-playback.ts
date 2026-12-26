import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { noteSound, tuneSteps } from '../tune/play-tune';
import type { Tune } from '../tune/saved-tune';

// How long a note sounds when its key is changed.
const TRY_SECONDS = 0.4;

/** Plays the tune back outside any run: which note sounds now, and how to start, stop, or try one key. */
export function usePlayback(api: PluginApi) {
  const [playing, setPlaying] = useState<number>();
  const [isPlaying, setIsPlaying] = useState(false);
  const stopSound = useRef<() => void>(() => undefined);
  const sound = api.services.get<SoundService>('sound');
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  useEffect(
    () => () => {
      stopSound.current();
    },
    [],
  );
  const play = ({ notes, bpm }: Tune) => {
    setIsPlaying(true);
    const steps = tuneSteps(notes, bpm, (semitones) => pitches.hertzOfSemitones(semitones));
    stopSound.current = sound.playPreview(steps, (step) => {
      setPlaying(step);
      if (step === undefined) setIsPlaying(false);
    });
  };
  return {
    playing,
    isPlaying,
    play,
    stop: () => {
      stopSound.current();
      stopSound.current = () => undefined;
    },
    tryKey: (semitone: number) => {
      sound.playNow(noteSound(pitches.hertzOfSemitones(semitone), TRY_SECONDS));
    },
  };
}

/** Playing the tune back. */
export type Playback = ReturnType<typeof usePlayback>;
