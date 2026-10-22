import type { WakeUpTimer } from '@rbs/engine';
import { makeWorkerTimer } from '../wake-up-timer';

/** The worker timer that wakes the engine. While the tab is hidden no screen frames come, so each tick also shows due drawings and highlights (07 §5). */
export function makeAppTimer(showDueVisuals: () => void): WakeUpTimer {
  const timer = makeWorkerTimer();
  return {
    start(onTick) {
      timer.start(() => {
        onTick();
        if (document.hidden) showDueVisuals();
      });
    },
    stop() {
      timer.stop();
    },
  };
}
