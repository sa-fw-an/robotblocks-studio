import { useRef, useState } from 'react';

/** How long a screen takes to ease out, with full motion and with reduced motion: the same times as its CSS. */
type LeaveTimes = { full: number; reduced: number };

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A start screen eases out before it goes: `leaveThen` marks it leaving, then acts once the motion has played. It acts once only. */
export function useLeave(times: LeaveTimes) {
  const [isLeaving, setIsLeaving] = useState(false);
  // A ref, not the state, so two quick presses in one frame still act once.
  const hasLeft = useRef(false);
  function leaveThen(act: () => void): void {
    if (hasLeft.current) return;
    hasLeft.current = true;
    setIsLeaving(true);
    window.setTimeout(act, isMotionReduced() ? times.reduced : times.full);
  }
  return { isLeaving, leaveThen };
}
