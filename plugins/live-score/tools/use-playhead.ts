import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { timeX } from '../timeline';
import { NAME_WIDTH } from './staff-name';

// While following, the playhead stays this far across the part of the timeline in view.
const FOLLOW_PLACE = 0.75;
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

// Notes are booked a little ahead of their sound, so the playhead reads the audio clock, not the newest note (07 §4).
function runTimeNow(api: PluginApi): number {
  return api.time.now() - api.time.toClockTime(0);
}

/** Moves the playhead to the sound now on every screen frame while the program runs, and scrolls to keep it in view until the user scrolls away. */
export function usePlayhead(api: PluginApi): Playhead {
  const scrollRef = useRef<HTMLDivElement>(null);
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
        if (isFollowing) {
          scroller.scrollLeft = x - (scroller.clientWidth - NAME_WIDTH) * FOLLOW_PLACE;
          ownScrollLeft.current = scroller.scrollLeft;
        }
      }
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, isFollowing]);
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
