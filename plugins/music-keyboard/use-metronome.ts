import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { PreviewStep, SoundService } from '../sound/services';

// A short high synth note ticks, so the metronome works without the drums plugin.
const CLICK_HZ = 1760;
// The count-in's clicks are lower, so the first beat of the recording stands out.
const COUNT_IN_HZ = 880;
const CLICK_SECONDS = 0.05;
const CLICK_VOLUME = 40;
const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'music-keyboard/metronome';
const COUNT_IN_BEATS = 3;
// The beats are booked this many at a time, each lot at the tempo then.
const BEATS_BOOKED = 16;
const SECONDS_PER_MINUTE = 60;

function clickStep(bpm: number, hz: number): PreviewStep {
  const note = {
    channel: CLICK_CHANNEL,
    instrument: CLICK_INSTRUMENT,
    hz,
    length: CLICK_SECONDS,
    volume: CLICK_VOLUME,
  };
  return { seconds: SECONDS_PER_MINUTE / bpm, notes: [note], hits: [] };
}

// The count-in's lower clicks, then a lot of beats, at the tempo now.
function listBeats(bpm: number, countInBeats: number): PreviewStep[] {
  return Array.from({ length: countInBeats + BEATS_BOOKED }, (_unused, beat) =>
    clickStep(bpm, beat < countInBeats ? COUNT_IN_HZ : CLICK_HZ),
  );
}

/** The metronome: a count-in of 3, 2, 1, then a click on each beat at the tempo, until it is turned off. */
export function useMetronome(api: PluginApi, bpm: number) {
  const [isOn, setIsOn] = useState(false);
  // 3, 2 or 1 during the count-in; undefined once the beats tick, or when off.
  const [countIn, setCountIn] = useState<number | undefined>(undefined);
  const bpmNow = useRef(bpm);
  bpmNow.current = bpm;
  const stopClicks = useRef<() => void>(() => undefined);
  useEffect(
    () => () => {
      stopClicks.current();
    },
    [],
  );

  const showBeat = (beat: number | undefined) => {
    if (beat === undefined) return;
    setCountIn(beat < COUNT_IN_BEATS ? COUNT_IN_BEATS - beat : undefined);
  };
  const toggle = () => {
    setIsOn(!isOn);
    setCountIn(isOn ? undefined : COUNT_IN_BEATS);
    if (isOn) {
      stopClicks.current();
      return;
    }
    const sound = api.services.get<SoundService>('sound');
    stopClicks.current = sound.playPreview(
      listBeats(bpmNow.current, COUNT_IN_BEATS),
      showBeat,
      () => listBeats(bpmNow.current, 0),
    );
  };
  return { isOn, countIn, toggle };
}
