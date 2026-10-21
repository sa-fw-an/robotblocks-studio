import type { WakeUpTimer } from '@rbs/engine';
import { makeWorkerTimer } from '../wake-up-timer';

/** The worker timer that wakes the engine. While the tab is hidden no screen frames come, so each tick also shows due highlights (07 §5). */
export function makeAppTimer(showDueHighlights: () => void): WakeUpTimer {
  const timer = makeWorkerTimer();
  return {
    start(onTick) {
      timer.start(() => {
        onTick();
        if (document.hidden) showDueHighlights();
      });
    },
    stop() {
      timer.stop();
    },
  };
}
