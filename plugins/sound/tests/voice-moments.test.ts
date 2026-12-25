import { expect, test } from 'vitest';
import { makeMomentReader } from '../voice-moments';

const RATE = 48_000;
const MEMORY = 32_768;

// The newest samples of an endless 220 Hz tone at `now` seconds, as the analyser gives them. Before 0 it is silent.
function toneUntil(now: number): Float32Array {
  const first = Math.round(now * RATE) - MEMORY;
  return new Float32Array(MEMORY).map((_sample, index) => {
    const at = first + index;
    return at < 0 ? 0 : 0.5 * Math.sin((2 * Math.PI * 220 * at) / RATE);
  });
}

function readAt(times: readonly number[]) {
  const read = makeMomentReader(RATE);
  return times.flatMap((now) => read(toneUntil(now), now));
}

test('the moments come 0.02 seconds apart, each once, however the reading is timed', () => {
  const moments = readAt([0.05, 0.1, 0.13, 0.31, 0.5]);

  moments.forEach(({ at }, index) => {
    expect(at).toBeCloseTo(index * 0.02);
  });
  expect(moments.at(-1)?.at).toBeGreaterThan(0.44);
});

test('a moment holds the pitch and the level of the wave there', () => {
  const moment = readAt([0.05, 0.1, 0.2]).at(-1);

  expect(moment?.hz).toBeGreaterThan(219);
  expect(moment?.hz).toBeLessThan(221);
  expect(moment?.level).toBeCloseTo(0.35, 1);
});

test('after a long pause, moments whose samples are gone are left out and the times stay right', () => {
  const times = readAt([0.1, 3]).map(({ at }) => at);

  expect(times.filter((at) => at > 0.1 && at < 2.3)).toEqual([]);
  expect(times.at(-1)).toBeGreaterThan(2.9);
});
