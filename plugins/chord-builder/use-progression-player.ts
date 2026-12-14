import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { beatSeconds, playChord } from './chord-sounds';
import type { Progression } from './progression';

const MILLISECONDS_PER_SECOND = 1000;

/** Plays each beat in turn, telling `hear` the beat sounding, then undefined at the end. Gives back a stop. */
function playProgression(
  api: PluginApi,
  { tonic, beats }: Progression,
  hear: (beat: number | undefined) => void,
): () => void {
  // Page timers are fine here: this is a preview, not program time.
  const beatMilliseconds = beatSeconds(api) * MILLISECONDS_PER_SECOND;
  // An empty beat plays nothing, but still takes its beat.
  const startBeat = (beat: number) => {
    const chord = beats[beat];
    if (chord !== undefined) playChord(api, tonic, chord);
    hear(beat);
  };
  startBeat(0);
  const later = beats.map((_chord, beat) =>
    setTimeout(
      () => {
        if (beat < beats.length - 1) startBeat(beat + 1);
        else hear(undefined);
      },
      (beat + 1) * beatMilliseconds,
    ),
  );
  return () => {
    for (const timer of later) clearTimeout(timer);
    hear(undefined);
  };
}

/** Playing the progression: the beat sounding now, and a play and a stop. */
export function useProgressionPlayer(api: PluginApi) {
  const [soundingBeat, setSoundingBeat] = useState<number | undefined>(undefined);
  const stopPlaying = useRef<(() => void) | undefined>(undefined);
  const stop = () => {
    stopPlaying.current?.();
    stopPlaying.current = undefined;
  };
  useEffect(() => stop, []);
  return {
    isPlaying: soundingBeat !== undefined,
    soundingBeat,
    play: (progression: Progression) => {
      stop();
      stopPlaying.current = playProgression(api, progression, setSoundingBeat);
    },
    stop,
  };
}
