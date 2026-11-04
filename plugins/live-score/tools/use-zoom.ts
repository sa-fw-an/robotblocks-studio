import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { scrollAfterZoom, zoomedIn, zoomedOut } from '../zoom';

/** A point of the score's view, in pixels from its top-left corner, that stays put while zooming. */
export type ZoomCentre = { x: number; y: number };

/** The score's zoom and the ways to change it; `level` 1 is the normal size. */
export type Zoom = {
  level: number;
  zoomTo: (level: number, centre?: ZoomCentre) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
};

// Where the view was before a zoom, so the same point can be put back under the centre, and
// whether that centre is a pointer or fingers, not the view's middle.
type Anchor = { left: number; top: number; centre: ZoomCentre; from: number; isAtPointer: boolean };

// A press of + or − glides to its zoom in this long; with less motion asked for, it jumps.
const GLIDE_MILLISECONDS = 150;

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function middleOf(scroller: HTMLElement | null): ZoomCentre {
  if (scroller === null) return { x: 0, y: 0 };
  return { x: scroller.clientWidth / 2, y: scroller.clientHeight / 2 };
}

// Zooms from one level to another over a few screen frames, easing out; `frame` keeps the next frame's id, to stop it.
function glide(
  from: number,
  to: number,
  zoomTo: (level: number) => void,
  frame: { current: number },
) {
  cancelAnimationFrame(frame.current);
  if (isMotionReduced()) {
    zoomTo(to);
    return;
  }
  // The glide starts at its first frame's time, so it counts on the screen's own clock.
  let start: number | undefined;
  const step = (now: number) => {
    start ??= now;
    const progress = Math.min(1, (now - start) / GLIDE_MILLISECONDS);
    const eased = 1 - (1 - progress) ** 3;
    zoomTo(from + (to - from) * eased);
    if (progress < 1) frame.current = requestAnimationFrame(step);
  };
  frame.current = requestAnimationFrame(step);
}

// After a zoom, the new size is laid out first, then the view scrolls back to its point.
function useScrollBack(
  scrollRef: RefObject<HTMLDivElement | null>,
  anchor: RefObject<Anchor | null>,
  level: number,
) {
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const { current } = anchor;
    if (scroller === null || current === null) return;
    anchor.current = null;
    scroller.scrollLeft = scrollAfterZoom(current.left, current.centre.x, current.from, level);
    const top = scrollAfterZoom(current.top, current.centre.y, current.from, level);
    scroller.scrollTop = top;
    // A frame kept one staff tall may not scroll that far (use-first-row-floor.ts), so the window
    // scrolls the rest, keeping the point under a pointer; + and − leave the toolbar in view.
    const windowBody = scroller.closest('.rbs-tool-body');
    if (current.isAtPointer && windowBody !== null)
      windowBody.scrollTop += top - scroller.scrollTop;
  }, [scrollRef, anchor, level]);
}

/** The score's zoom, kept while the window is open. A zoom keeps the point under the pointer, or the view's middle, where it was. */
export function useZoom(scrollRef: RefObject<HTMLDivElement | null>): Zoom {
  const [level, setLevel] = useState(1);
  const levelRef = useRef(1);
  const anchor = useRef<Anchor | null>(null);
  const frame = useRef(0);
  const zoomTo = (to: number, pointer?: ZoomCentre) => {
    const scroller = scrollRef.current;
    if (scroller === null) return;
    // Zooms faster than the screen draws keep the view from before the first of them.
    const before = { left: scroller.scrollLeft, top: scroller.scrollTop, from: levelRef.current };
    const centre = pointer ?? middleOf(scroller);
    anchor.current = { ...(anchor.current ?? before), centre, isAtPointer: pointer !== undefined };
    levelRef.current = to;
    setLevel(to);
  };
  useScrollBack(scrollRef, anchor, level);
  useEffect(() => {
    const glideFrame = frame;
    return () => {
      cancelAnimationFrame(glideFrame.current);
    };
  }, []);
  const glideTo = (to: number) => {
    glide(levelRef.current, to, zoomTo, frame);
  };
  return {
    level,
    zoomTo,
    zoomIn: () => {
      glideTo(zoomedIn(levelRef.current));
    },
    zoomOut: () => {
      glideTo(zoomedOut(levelRef.current));
    },
    reset: () => {
      glideTo(1);
    },
  };
}
