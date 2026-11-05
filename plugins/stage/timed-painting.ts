import type { StagePainter } from './stage-painter';

/** What the stage piece asks of the run: whether it is paused, and the run time now. */
export type RunClock = { isPaused: () => boolean; runTimeNow: () => number };

/** Paints the stage as it shows at the run time now; `stop` stops asking for screen frames. */
export type TimedPainting = { paintNow: () => void; stop: () => void };

// An animated GIF picks its frame, and a sprite effect its look, by run time, so Pause and Step, which stop run time, hold them (07 §3.2).
/** Paints at the run time now, and again on every screen frame while an animated GIF or a sprite effect shows. */
export function startTimedPainting(clock: RunClock, painter: StagePainter): TimedPainting {
  let runTime = 0;
  let frameRequest: number | undefined;
  const paintNow = () => {
    // Only a GIF or an effect needs the run time, and one shows only after a run began, so a stage
    // painted while the app is still starting (a resize, a fresh project) never asks for it.
    if (painter.isAnimated() && !clock.isPaused()) runTime = clock.runTimeNow();
    const isAnimated = painter.paint(runTime);
    if (!isAnimated || frameRequest !== undefined) return;
    frameRequest = requestAnimationFrame(() => {
      frameRequest = undefined;
      paintNow();
    });
  };
  const stop = () => {
    if (frameRequest !== undefined) cancelAnimationFrame(frameRequest);
  };
  return { paintNow, stop };
}
