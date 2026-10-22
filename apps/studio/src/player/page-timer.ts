import type { WakeUpTimer } from '@rbs/engine';

// The app's worker timer would be a second file; the one-file page uses a page timer instead (07 §4.1).
const TICK_MILLISECONDS = 25;

/** A page timer that wakes the engine about every 25 ms. It never decides when a block runs (07 §4.1). */
export function makePageTimer(): WakeUpTimer {
  let timer: ReturnType<typeof setInterval> | undefined;
  return {
    start(onTick) {
      clearInterval(timer);
      timer = setInterval(onTick, TICK_MILLISECONDS);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
    },
  };
}
