import { useRef, useState } from 'react';
import { isMotionReduced } from '../motion-reduced';

/** How long a screen takes to ease out, with full motion and with reduced motion: the same times as its CSS. */
type LeaveTimes = { full: number; reduced: number };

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
