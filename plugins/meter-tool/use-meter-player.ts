import { useEffect, useState } from 'react';
import { fractionToNumber } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import type { ToolMeter } from './meter-model';

const QUARTERS_PER_WHOLE_NOTE = 4;
// A high synth note on strong beats and a low one on weak ones work without the drums plugin.
const STRONG_HZ = 880;
const WEAK_HZ = 440;
const CLICK_SECONDS = 0.08;
const CLICK_VOLUME = 50;
const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'meter-tool';
// At least this many beats are booked at a time, so a busy page never makes them late.
const FEWEST_BEATS_BOOKED = 64;
// A beat value like 1/10000 would book beats faster than the page can. 1/256 at the fastest tempo lasts longer.
const SHORTEST_BEAT_SECONDS = 0.0005;

function beatStep(seconds: number, isStrong: boolean): PreviewStep {
  const note = {
    channel: CLICK_CHANNEL,
    instrument: CLICK_INSTRUMENT,
    hz: isStrong ? STRONG_HZ : WEAK_HZ,
    length: CLICK_SECONDS,
    volume: CLICK_VOLUME,
  };
  return { seconds, notes: [note], hits: [] };
}

/** Whole bars of the meter at the project's tempo: a 3/8 beat lasts a dotted quarter note. */
export function barSteps(meter: ToolMeter, tempo: MusicTempoService): PreviewStep[] {
  const beatSeconds = tempo.secondsOf(fractionToNumber(meter.beatValue) * QUARTERS_PER_WHOLE_NOTE);
  const seconds = Math.max(SHORTEST_BEAT_SECONDS, beatSeconds);
  const bars = Math.ceil(FEWEST_BEATS_BOOKED / meter.beats);
  return Array.from({ length: bars * meter.beats }, (_unused, place) =>
    beatStep(seconds, meter.strongBeats.includes((place % meter.beats) + 1)),
  );
}

/** While playing, goes round the bar as a preview on the sound clock, giving the beat sounding now. */
export function useMeterPlayer(api: PluginApi, meter: ToolMeter, isPlaying: boolean) {
  const [playingBeat, setPlayingBeat] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!isPlaying) return;
    const steps = barSteps(meter, api.services.get<MusicTempoService>('music.tempo'));
    return api.services.get<SoundService>('sound').playPreview(
      steps,
      (step) => {
        setPlayingBeat(step === undefined ? undefined : (step % meter.beats) + 1);
      },
      () => steps,
    );
  }, [api, meter, isPlaying]);
  return playingBeat;
}
