import type { WakeUpTimer } from '@rbs/engine';

/** A background worker that wakes the engine about every 25 ms. It never decides when a block runs (07 §4.1). */
export function makeWorkerTimer(): WakeUpTimer {
  let worker: Worker | undefined;
  return {
    start(onTick) {
      worker?.terminate();
      worker = new Worker(new URL('./wake-up-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = () => {
        onTick();
      };
    },
    stop() {
      worker?.terminate();
      worker = undefined;
    },
  };
}
