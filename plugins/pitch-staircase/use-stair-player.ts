import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-staircase';
const PREVIEW_VOLUME = 50;
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** What is playing now: nothing, one stair, the chord of all stairs, or the scale up and down. */
export type Playing = 'stair' | 'chord' | 'scale' | undefined;

/** What a play sounds, one beat at a time: the places of the stairs that sound together in each beat. */
type Steps = number[][];

/** The chord: every stair at once, for one beat. */
export function chordSteps(stairCount: number): Steps {
  return [Array.from({ length: stairCount }, (_unused, place) => place)];
}

/** The scale: from the lowest stair up to the highest, then back down, one stair a beat. */
export function scaleSteps(stairCount: number): Steps {
  const lowestFirst = Array.from(
    { length: stairCount },
    (_unused, place) => stairCount - 1 - place,
  );
  return [...lowestFirst, ...lowestFirst.toReversed().slice(1)].map((place) => [place]);
}

// Each stair sounds for one beat at the project's tempo (07 §7).
function beatSeconds(api: PluginApi): number {
  return SECONDS_PER_MINUTE / api.services.get<MusicTempoService>('music.tempo').projectTempo();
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
