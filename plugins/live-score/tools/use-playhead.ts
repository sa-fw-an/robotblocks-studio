import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { followScrollLeft } from '../follow-scroll';
import { timeAt, timeX } from '../timeline';
import type { Timeline } from '../timeline';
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

/** How the score is drawn: how its run time is spaced, where its music ends, in pixels, its zoom, and which view it is in. */
type DrawnScore = { timeline: Timeline; musicEndX: number; zoom: number; view: string };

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

// Gives a function that moves the playhead to a run time and returns its x. Another view spaces the
// score its own way, and a stopped playhead stays at its moment there.
function useMovePlayhead(playheadRef: RefObject<HTMLDivElement | null>, timeline: Timeline) {
  const lastTime = useRef(0);
  const moveTo = useCallback(
    (seconds: number) => {
      lastTime.current = seconds;
      const x = timeX(timeline, seconds);
      playheadRef.current?.style.setProperty('transform', `translateX(${String(x)}px)`);
      return x;
    },
    [playheadRef, timeline],
  );
  useLayoutEffect(() => {
    moveTo(lastTime.current);
  }, [moveTo]);
  return moveTo;
}

// Each view spaces the score its own way, so a change of view scrolls to keep the same moment at the left edge.
function useKeepMoment(
  scrollRef: RefObject<HTMLDivElement | null>,
  { timeline, zoom, view }: DrawnScore,
) {
  const scroll = useRef({ left: 0, own: 0 });
  const drawn = useRef({ timeline, view });
  useLayoutEffect(() => {
    const before = drawn.current;
    drawn.current = { timeline, view };
    const scroller = scrollRef.current;
    if (before.view === view || scroller === null) return;
    const moment = timeAt(before.timeline, scroll.current.left / zoom);
    scroller.scrollLeft = timeX(timeline, moment) * zoom;
    scroll.current = { left: scroller.scrollLeft, own: scroller.scrollLeft };
  }, [scrollRef, timeline, view, zoom]);
  // Zooming scrolls the score itself, so it never stops the following.
  useLayoutEffect(() => {
    scroll.current.own = scrollRef.current?.scrollLeft ?? 0;
  }, [scrollRef, zoom]);
  return scroll;
}

/** Moves the playhead to the sound now on every screen frame while the program runs, and scrolls to keep it in view until the user scrolls away. */
export function usePlayhead(
  api: PluginApi,
  scrollRef: RefObject<HTMLDivElement | null>,
  drawn: DrawnScore,
): Playhead {
  const { timeline, musicEndX, zoom } = drawn;
  const playheadRef = useRef<HTMLDivElement>(null);
  const scroll = useKeepMoment(scrollRef, drawn);
  const moveTo = useMovePlayhead(playheadRef, timeline);
  const [isFollowing, setIsFollowing] = useState(true);
  useEffect(() => {
    let frame = 0;
    const showFrame = () => {
      const scroller = scrollRef.current;
      const playhead = playheadRef.current;
      if (api.engine.status() === 'running' && scroller !== null && playhead !== null) {
        const x = moveTo(api.time.runTimeNow());
        if (isFollowing) scroll.current.own = scrollToPlayhead(scroller, x, musicEndX, zoom);
      }
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, isFollowing, moveTo, musicEndX, scroll, scrollRef, zoom]);
  const onScroll = () => {
    const scroller = scrollRef.current;
    if (scroller === null) return;
    scroll.current.left = scroller.scrollLeft;
    if (Math.abs(scroller.scrollLeft - scroll.current.own) > SCROLL_SLACK) setIsFollowing(false);
  };
  const follow = () => {
    setIsFollowing(true);
  };
  return { scrollRef, playheadRef, isFollowing, follow, onScroll };
}
