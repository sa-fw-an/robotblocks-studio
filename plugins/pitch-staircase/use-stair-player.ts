import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { beatSeconds } from './stair-blocks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-staircase';
const PREVIEW_VOLUME = 50;
const MILLISECONDS_PER_SECOND = 1000;

/** What is playing now: nothing, one stair, the chord of all stairs, or the scale up and down. */
export type Playing = 'stair' | 'chord' | 'scale' | undefined;

/** What a play sounds, one beat at a time: the places of the stairs that sound together in each beat. */
type Steps = number[][];

/** The chord: every stair at once, for one beat. */
export function chordSteps(stairCount: number): Steps {
  return [Array.from({ length: stairCount }, (_unused, place) => place)];
}

/** The scale: from the lowest stair up to the highest, then back down, one stair a beat (v3 playUpAndDown). */
export function scaleSteps(stairCount: number): Steps {
  const lowestFirst = Array.from(
    { length: stairCount },
    (_unused, place) => stairCount - 1 - place,
  );
  return [...lowestFirst, ...lowestFirst.toReversed().slice(1)].map((place) => [place]);
}

function playHertz(api: PluginApi, hz: number): void {
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
    length: beatSeconds(api),
    volume: PREVIEW_VOLUME,
  });
}

/** Plays stairs with page timers (a preview, not program time) and says which stairs sound now, by place. */
export function useStairPlayer(api: PluginApi) {
  const [playing, setPlaying] = useState<Playing>(undefined);
  const [sounding, setSounding] = useState<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stop = () => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
    setPlaying(undefined);
    setSounding([]);
  };
  useEffect(() => stop, []);

  // The first beat sounds at once; the player stops after the last.
  const play = (kind: Playing, steps: Steps, hertz: readonly number[]) => {
    stop();
    setPlaying(kind);
    const beat = beatSeconds(api) * MILLISECONDS_PER_SECOND;
    steps.forEach((places, index) => {
      const sound = () => {
        for (const place of places) playHertz(api, hertz[place] ?? 0);
        setSounding(places);
      };
      if (index === 0) sound();
      else timers.current.push(setTimeout(sound, index * beat));
    });
    timers.current.push(setTimeout(stop, steps.length * beat));
  };

  return { playing, sounding, stop, play };
}
