import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-staircase';
const PREVIEW_VOLUME = 50;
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

// Each stair sounds for one beat at the project's tempo.
function beatSeconds(api: PluginApi): number {
  return SECONDS_PER_MINUTE / api.services.get<MusicTempoService>('music.tempo').projectTempo();
}

function previewStep(places: number[], hertz: readonly number[], seconds: number): PreviewStep {
  const notes = places.map((place) => ({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: hertz[place] ?? 0,
    length: seconds,
    volume: PREVIEW_VOLUME,
  }));
  return { seconds, notes, hits: [] };
}

/** Plays stairs as a preview on the sound clock and says which stairs sound now, by place. */
export function useStairPlayer(api: PluginApi) {
  const [playing, setPlaying] = useState<Playing>(undefined);
  const [sounding, setSounding] = useState<number[]>([]);
  // The stop of the preview playing now. Stopping one that ended does nothing.
  const stopPreview = useRef<() => void>(() => undefined);

  const stop = () => {
    stopPreview.current();
  };
  useEffect(() => stop, []);

  const play = (kind: Playing, steps: Steps, hertz: readonly number[]) => {
    stop();
    setPlaying(kind);
    const seconds = beatSeconds(api);
    const previewSteps = steps.map((places) => previewStep(places, hertz, seconds));
    stopPreview.current = api.services
      .get<SoundService>('sound')
      .playPreview(previewSteps, (step) => {
        setSounding(step === undefined ? [] : (steps[step] ?? []));
        if (step === undefined) setPlaying(undefined);
      });
  };

  return { playing, sounding, stop, play };
}
