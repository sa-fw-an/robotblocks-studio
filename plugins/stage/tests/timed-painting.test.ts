import { afterEach, expect, test, vi } from 'vitest';
import type { StagePainter } from '../stage-painter';
import { startTimedPainting } from '../timed-painting';

/** A run clock the test moves by hand, and the screen frames the painting asked for. */
function startWorld(isAnimated: boolean) {
  const run = { isPaused: false, runTime: 0, timesAsked: 0 };
  const paintedAt: number[] = [];
  const waitingFrames: (() => void)[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => waitingFrames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => waitingFrames.splice(0));
  const painter: StagePainter = {
    resize: () => undefined,
    paint: (runTime) => {
      paintedAt.push(runTime);
      return isAnimated;
    },
    repaintBackdrop: () => undefined,
    isAnimated: () => isAnimated,
  };
  const clock = {
    isPaused: () => run.isPaused,
    runTimeNow: () => {
      run.timesAsked += 1;
      return run.runTime;
    },
  };
  const painting = startTimedPainting(clock, painter);
  const nextScreenFrame = () => {
    for (const callback of waitingFrames.splice(0)) callback();
  };
  return { run, paintedAt, waitingFrames, painting, nextScreenFrame };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('while a GIF shows, the stage paints again on each screen frame at the run time then', () => {
  const world = startWorld(true);
  world.painting.paintNow();

  world.run.runTime = 0.5;
  world.nextScreenFrame();

  expect(world.paintedAt).toEqual([0, 0.5]);
});

test('Pause holds the run time, so a GIF holds its frame', () => {
  const world = startWorld(true);
  world.run.runTime = 1;
  world.painting.paintNow();

  world.run.isPaused = true;
  world.run.runTime = 3;
  world.nextScreenFrame();

  expect(world.paintedAt).toEqual([1, 1]);
});

test('with only still pictures, no screen frame is asked for', () => {
  const world = startWorld(false);

  world.painting.paintNow();

  expect(world.waitingFrames).toHaveLength(0);
});

test('stop lets go of the screen frame it asked for', () => {
  const world = startWorld(true);
  world.painting.paintNow();

  world.painting.stop();

  expect(world.waitingFrames).toHaveLength(0);
});

test('with only still pictures, the run time is never asked for, so a stage can paint while the app starts', () => {
  const world = startWorld(false);

  world.painting.paintNow();

  expect(world.run.timesAsked).toBe(0);
});
