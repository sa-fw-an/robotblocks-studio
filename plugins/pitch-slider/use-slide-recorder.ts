import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { readSteps } from './slide-path';
import type { SlideMoment, SlideStep } from './slide-path';
import { beatSeconds, bendTone, holdTone, letGoOfTone, loadTone, playTone } from './slider-tones';

const MILLISECONDS_PER_SECOND = 1000;
const SIXTEENTH_BEATS = 0.25;

// A new moment takes the place of any planned after it, like the end of a tone an arrow key played.
function withMoment(path: readonly SlideMoment[], moment: SlideMoment): SlideMoment[] {
  return [...path.filter(({ time }) => time <= moment.time), moment];
}

/** What moving a slider does: a drag holds one tone that follows it, and a step plays a tone of one beat. */
export type SlideHands = {
  press: (hz: number) => void;
  slide: (hz: number) => void;
  letGo: () => void;
  step: (hz: number) => void;
};

// Remembers what sounded when, while recording.
function useSlidePath() {
  const [isRecording, setIsRecording] = useState(false);
  const path = useRef<SlideMoment[]>([]);
  return {
    isRecording,
    remember: (hz: number | null, delaySeconds = 0) => {
      if (!isRecording) return;
      const time = performance.now() + delaySeconds * MILLISECONDS_PER_SECOND;
      path.current = withMoment(path.current, { time, hz });
    },
    // Starts or stops recording with an empty path, and gives the path so far.
    turn: (shouldRecord: boolean): readonly SlideMoment[] => {
      const recorded = path.current;
      path.current = [];
      setIsRecording(shouldRecord);
      return recorded;
    },
  };
}

type SlidePath = ReturnType<typeof useSlidePath>;

function useSlideHands(api: PluginApi, { remember }: SlidePath): SlideHands {
  const isHolding = useRef(false);
  const step = (hz: number) => {
    const seconds = beatSeconds(api, 1);
    playTone(api, hz, seconds);
    remember(hz);
    remember(null, seconds);
  };
  return {
    step,
    press: (hz) => {
      isHolding.current = true;
      holdTone(api, hz);
      remember(hz);
    },
    slide: (hz) => {
      // A key like Page Up, or a screen reader, moves the slider with nothing held.
      if (!isHolding.current) {
        step(hz);
        return;
      }
      bendTone(api, hz);
      remember(hz);
    },
    letGo: () => {
      if (!isHolding.current) return;
      isHolding.current = false;
      letGoOfTone(api);
      remember(null);
    },
  };
}

/** Plays the sliders as they move and, while recording, remembers what sounded when. `keepRecording` gets the steps when it stops. */
export function useSlideRecorder(api: PluginApi, keepRecording: (steps: SlideStep[]) => void) {
  const path = useSlidePath();
  const hands = useSlideHands(api, path);
  useEffect(() => {
    loadTone(api);
    return () => {
      letGoOfTone(api);
    };
  }, [api]);
  const toggleRecording = () => {
    hands.letGo();
    const recorded = path.turn(!path.isRecording);
    const sixteenth = beatSeconds(api, SIXTEENTH_BEATS) * MILLISECONDS_PER_SECOND;
    const steps = readSteps(recorded, sixteenth);
    if (steps.length > 0) keepRecording(steps);
  };
  return { hands, isRecording: path.isRecording, toggleRecording };
}
