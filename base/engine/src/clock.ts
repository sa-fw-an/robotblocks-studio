import type { Clock } from '@rbs/plugin-api';

// The engine has no timer of its own. The App layer hands it one; tests hand it the test clock (07 §3.1).
export type WakeUpTimer = {
  start(onTick: () => void): void;
  stop(): void;
};

const MILLISECONDS_PER_SECOND = 1000;

export const baseClock: Clock = {
  now: () => performance.now() / MILLISECONDS_PER_SECOND,
  ready: () => Promise.resolve(true),
  outputDelay: () => 0,
};

export type TestClock = Clock & WakeUpTimer & { advance(seconds: number): void };

export function createTestClock(): TestClock {
  let time = 0;
  let onTick: (() => void) | undefined;
  return {
    now: () => time,
    ready: () => Promise.resolve(true),
    outputDelay: () => 0,
    start(listener) {
      onTick = listener;
    },
    stop() {
      onTick = undefined;
    },
    advance(seconds) {
      time += seconds;
      onTick?.();
    },
  };
}
