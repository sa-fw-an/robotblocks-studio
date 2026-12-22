import { useEffect, useRef, useState } from 'react';

/** How the intro leaves: `slow` once it has played to its end, `quick` on Skip, `plain` from a still frame. */
export type LeaveKind = 'slow' | 'quick' | 'plain';

/** Where the leaving is: still playing, fading to black, or fading up into the next screen. */
export type LeavePhase = 'playing' | 'black' | 'up';

type LeaveTimes = { toBlack: number; fadeUp: number };

// The same times as the leave motion in intro.css.
const LEAVE_TIMES: Record<LeaveKind, LeaveTimes> = {
  slow: { toBlack: 900, fadeUp: 700 },
  quick: { toBlack: 350, fadeUp: 500 },
  plain: { toBlack: 0, fadeUp: 200 },
};

type LeaveSteps = {
  // Runs while the screen is black: the next screen goes in underneath.
  handOver: () => void;
  // Runs once the intro has faded away.
  finish: () => void;
};

/** Fades the intro to black, then up into the next screen. `leave` starts it once; later calls do nothing. */
export function useLeaveFilm(steps: LeaveSteps) {
  const [phase, setPhase] = useState<LeavePhase>('playing');
  const [leaveKind, setLeaveKind] = useState<LeaveKind>();
  // A ref, not the state, so two quick presses in one frame still leave once.
  const hasLeft = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const started = timers.current;
    return () => {
      started.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, []);
  function leave(kind: LeaveKind): void {
    if (hasLeft.current) return;
    hasLeft.current = true;
    const times = LEAVE_TIMES[kind];
    setLeaveKind(kind);
    setPhase('black');
    const goUp = () => {
      setPhase('up');
      steps.handOver();
    };
    timers.current.push(
      window.setTimeout(goUp, times.toBlack),
      window.setTimeout(steps.finish, times.toBlack + times.fadeUp),
    );
  }
  return { phase, leaveKind, leave };
}
