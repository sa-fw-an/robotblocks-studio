import { definePlugin } from '@rbs/plugin-api';
import { makeSoundService } from './sound-service';
import type { SoundCheckService } from './sound-service';
import { makeToneOutput } from './tone-output';

// `stop` is handed no api, so this is its only way to reach what `start` made (03 §4.3).
let letGoOfSound: (() => void) | undefined;

function unlockOnFirstTouch(unlock: () => Promise<boolean>): () => void {
  // Browsers start sound only during a click or key press; any one on the page will do (07 §11).
  const listener = (): void => {
    void unlock();
  };
  window.addEventListener('click', listener, { once: true });
  window.addEventListener('keydown', listener, { once: true });
  return () => {
    window.removeEventListener('click', listener);
    window.removeEventListener('keydown', listener);
  };
}

export default definePlugin({
  start(api) {
    const output = makeToneOutput();
    api.time.provideClock(output);
    api.services.provide('sound', makeSoundService(api.time, output));
    const stopListening = unlockOnFirstTouch(() => output.ready());
    letGoOfSound = () => {
      stopListening();
      output.dispose();
    };
  },
  stop() {
    letGoOfSound?.();
    letGoOfSound = undefined;
  },
  run: {
    stopped(api) {
      api.services.get<SoundCheckService>('sound').silence();
    },
  },
});
