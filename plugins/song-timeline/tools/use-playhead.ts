import type { PluginApi } from '@rbs/plugin-api';
import { useEffect } from 'react';
import type { RefObject } from 'react';

// Where the playhead stands in the view after the view turned on to it, from its left edge.
const TURNED_PLACE = 0.1;

// The run time sounding now, from the audio clock: notes are booked a little ahead of their sound.
function runTimeNow(api: PluginApi): number {
  return api.time.now() - api.time.toClockTime(0);
}

// The view turns on like a page as the playhead leaves it, and back when a loop begins again. A person who scrolled away stays there.
function turnPage(scroller: HTMLElement, x: number, lastX: number): void {
  const edge = scroller.scrollLeft + scroller.clientWidth;
  const isLeaving = lastX <= edge && x > edge;
  const isGoingBack = x < lastX && x < scroller.scrollLeft;
  if (isLeaving || isGoingBack) scroller.scrollLeft = x - scroller.clientWidth * TURNED_PLACE;
}

/** Moves the playhead to the sound now on every screen frame while the program plays, and hides it when it doesn't. */
export function usePlayhead(
  api: PluginApi,
  refs: { scroller: RefObject<HTMLElement | null>; playhead: RefObject<HTMLElement | null> },
  { isPlaying, zoom, end }: { isPlaying: boolean; zoom: number; end: number },
): void {
  const { scroller, playhead } = refs;
  useEffect(() => {
    if (!isPlaying) return;
    let lastX = 0;
    let frame = 0;
    const showFrame = () => {
      const seconds = runTimeNow(api);
      const x = Math.max(0, seconds) * zoom;
      if (playhead.current !== null) {
        playhead.current.hidden = seconds > end;
        playhead.current.style.transform = `translateX(${String(x)}px)`;
      }
      if (scroller.current !== null && seconds <= end) turnPage(scroller.current, x, lastX);
      lastX = x;
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    const line = playhead.current;
    return () => {
      cancelAnimationFrame(frame);
      if (line !== null) line.hidden = true;
    };
  }, [api, scroller, playhead, isPlaying, zoom, end]);
}
