import { useEffect, useRef, useState } from 'react';

/** How the intro leaves: `full` once it has played to its end, `short` on Skip, `plain` from a still frame. */
export type ChapterKind = 'full' | 'short' | 'plain';

/** Where the leaving is: still playing, fading to black, or fading up into the next screen. */
export type ChapterPhase = 'playing' | 'black' | 'up';

type ChapterTimes = { toBlack: number; hold: number; fadeUp: number };

// The same times as the chapter motion in intro.css. Like a game's chapter break: fade to black, hold, fade up.
const CHAPTER_TIMES: Record<ChapterKind, ChapterTimes> = {
  full: { toBlack: 1400, hold: 400, fadeUp: 1000 },
  short: { toBlack: 350, hold: 0, fadeUp: 500 },
  plain: { toBlack: 0, hold: 0, fadeUp: 200 },
};

type ChapterSteps = {
  // Runs while the screen is black: the next screen goes in underneath.
  handOver: () => void;
  // Runs once the intro has faded away.
  finish: () => void;
};

/** The intro's chapter break. `leave` starts it once; later calls do nothing. */
export function useChapterBreak(steps: ChapterSteps) {
  const [phase, setPhase] = useState<ChapterPhase>('playing');
  const [chapter, setChapter] = useState<ChapterKind>();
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
  function leave(kind: ChapterKind): void {
    if (hasLeft.current) return;
    hasLeft.current = true;
    const times = CHAPTER_TIMES[kind];
    setChapter(kind);
    setPhase('black');
    const goUp = () => {
      setPhase('up');
      steps.handOver();
    };
    timers.current.push(
      window.setTimeout(goUp, times.toBlack),
      window.setTimeout(steps.finish, times.toBlack + times.hold + times.fadeUp),
    );
  }
  return { phase, chapter, leave };
}
