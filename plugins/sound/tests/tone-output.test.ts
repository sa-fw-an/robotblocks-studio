import { expect, test, vi } from 'vitest';
import { makeToneOutput } from '../tone-output';

// A stand-in for Tone's one shared audio context: it keeps its statechange listeners.
const toneContext = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    listeners,
    state: 'suspended',
    rawContext: { currentTime: 0 },
    on: (_event: string, listener: () => void) => listeners.add(listener),
    off: (_event: string, listener: () => void) => listeners.delete(listener),
  };
});

vi.mock('tone', () => ({
  getContext: () => toneContext,
  start: () => Promise.resolve(),
  Gain: class {
    toDestination() {
      return this;
    }
    dispose() {
      return this;
    }
  },
}));

test("letting go of the output stops listening to Tone's audio context", () => {
  const output = makeToneOutput();
  output.onUnlockChange(() => undefined);
  expect(toneContext.listeners.size).toBe(1);

  output.dispose();

  expect(toneContext.listeners.size).toBe(0);
});
