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
// The beats are booked this many at a time, and the next lot as the last one ends, so it ticks until stopped.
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
  // Stopping a preview also tells it ended, so only a metronome still on books more beats.
  const isOnNow = useRef(false);
  const stopBooked = useRef<() => void>(() => undefined);
  const stop = () => {
    isOnNow.current = false;
    stopBooked.current();
  };
  useEffect(() => stop, []);

  const bookBeats = (countInBeats: number) => {
    const beats = listBeats(bpmNow.current, countInBeats);
    stopBooked.current = api.services.get<SoundService>('sound').playPreview(beats, (beat) => {
      if (beat !== undefined) setCountIn(beat < countInBeats ? countInBeats - beat : undefined);
      else if (isOnNow.current) bookBeats(0);
    });
  };
  const toggle = () => {
    if (isOn) stop();
    isOnNow.current = !isOn;
    setIsOn(!isOn);
    setCountIn(isOn ? undefined : COUNT_IN_BEATS);
    if (!isOn) bookBeats(COUNT_IN_BEATS);
  };
  return { isOn, countIn, toggle };
}
