import { definePlugin } from '@rbs/plugin-api';
import type { SoundService } from './services';
import { makeSoundService } from './sound-service';
import { makeToneOutput } from './tone-output';

let sound: SoundService | undefined;

function unlockOnFirstTouch(unlock: () => Promise<boolean>): void {
  // Browsers start sound only during a click or key press; any one on the page will do (07 §11).
  const listener = (): void => {
    void unlock();
  };
  window.addEventListener('click', listener, { once: true });
  window.addEventListener('keydown', listener, { once: true });
}

export default definePlugin({
  start(api) {
    const output = makeToneOutput();
    api.time.provideClock(output);
    sound = makeSoundService(api.time, output);
    api.services.provide('sound', sound);
    unlockOnFirstTouch(() => output.ready());
  },
  run: {
    stopped() {
      sound?.silence();
    },
  },
});
