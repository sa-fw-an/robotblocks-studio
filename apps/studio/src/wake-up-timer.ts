import type { WakeUpTimer } from '@rbs/engine';
import { makePageTimer } from './player/page-timer';

/** A background worker that wakes the engine about every 25 ms, or a page timer where the worker can't run. It never decides when a block runs. */
export function makeWorkerTimer(): WakeUpTimer {
  const pageTimer = makePageTimer();
  let worker: Worker | undefined;
  function stop(): void {
    worker?.terminate();
    worker = undefined;
    pageTimer.stop();
  }
  function startWorker(onTick: () => void): void {
    const started = new Worker(new URL('./wake-up-worker.ts', import.meta.url), { type: 'module' });
    started.onmessage = () => {
      onTick();
    };
    // Its file is gone when a new release came out while this page was open.
    started.onerror = () => {
      if (worker !== started) return;
      stop();
      pageTimer.start(onTick);
    };
    worker = started;
  }
  return {
    start(onTick) {
      stop();
      try {
        startWorker(onTick);
      } catch {
        pageTimer.start(onTick);
      }
    },
    stop,
  };
}
