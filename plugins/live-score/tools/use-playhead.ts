import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { followScrollLeft } from '../follow-scroll';
import { timeX } from '../timeline';
import { NAME_WIDTH } from './staff-name';

// The browser may round a scroll position, so a smaller change than this is our own scroll.
const SCROLL_SLACK = 1;

/** The playhead and the scrolling that follows it, for the view to attach to its elements. */
export type Playhead = {
  scrollRef: RefObject<HTMLDivElement | null>;
  playheadRef: RefObject<HTMLDivElement | null>;
  isFollowing: boolean;
  follow: () => void;
  onScroll: () => void;
};

/** The run time sounding now, from the audio clock: notes are booked a little ahead of their sound (07 §4). */
export function runTimeNow(api: PluginApi): number {
  return api.time.now() - api.time.toClockTime(0);
}

// Scrolls to follow the playhead, at x on the timeline; gives the new scroll.
function scrollToPlayhead(
  scroller: HTMLElement,
  x: number,
  musicEndX: number,
  zoom: number,
): number {
  const inView = scroller.clientWidth - NAME_WIDTH * zoom;
  scroller.scrollLeft = followScrollLeft(x, musicEndX, inView, zoom);
  return scroller.scrollLeft;
}

/** Moves the playhead to the sound now on every screen frame while the program runs, and scrolls to keep it in view until the user scrolls away. `musicEndX` is where the music ends on the timeline; `zoom` is how big the score is drawn. */
export function usePlayhead(
  api: PluginApi,
  scrollRef: RefObject<HTMLDivElement | null>,
  musicEndX: number,
  zoom: number,
): Playhead {
  const playheadRef = useRef<HTMLDivElement>(null);
  const ownScrollLeft = useRef(0);
  const [isFollowing, setIsFollowing] = useState(true);
  useEffect(() => {
    let frame = 0;
    const showFrame = () => {
      const scroller = scrollRef.current;
      const playhead = playheadRef.current;
      if (api.engine.status() === 'running' && scroller !== null && playhead !== null) {
        const x = timeX(runTimeNow(api));
        playhead.style.transform = `translateX(${x}px)`;
        if (isFollowing) ownScrollLeft.current = scrollToPlayhead(scroller, x, musicEndX, zoom);
      }
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, isFollowing, musicEndX, zoom]);
  // Zooming scrolls the score itself, so it never stops the following.
  useLayoutEffect(() => {
    ownScrollLeft.current = scrollRef.current?.scrollLeft ?? 0;
  }, [scrollRef, zoom]);
  const onScroll = () => {
    const scroller = scrollRef.current;
    if (scroller === null) return;
    if (Math.abs(scroller.scrollLeft - ownScrollLeft.current) > SCROLL_SLACK) setIsFollowing(false);
  };
  const follow = () => {
    setIsFollowing(true);
  };
  return { scrollRef, playheadRef, isFollowing, follow, onScroll };
}
