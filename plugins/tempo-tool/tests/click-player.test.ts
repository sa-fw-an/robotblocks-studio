import { expect, test } from 'vitest';
import type { SoundClockService } from '../../sound/services';
import { makeClickPlayer } from '../click-player';

const FRAME_SECONDS = 1 / 60;
// The sound clock counts from another moment than the page's.
const CLOCK_OFFSET = 7;

function notUsed(): never {
  throw new Error('The clicks should not need this');
}

function metronomesAt(...tempos: number[]) {
  return tempos.map((bpm) => ({ bpm, beatValue: '1/4' }));
}

/** A player on a sound clock that moves in steps of `clockStep` seconds, as a browser's does, and the clicks booked. */
function makeTestPlayer(clockStep = 0.01) {
  let page = 0;
  let clicks: number[] = [];
  const now = () => CLOCK_OFFSET + Math.floor(page / clockStep) * clockStep;
  const clock: SoundClockService = {
    now,
    book: (_sounds, at) => clicks.push(Math.max(at, now())),
    cancelBooked: () => {
      clicks = clicks.filter((at) => at <= now());
    },
    turnOn: notUsed,
    outputDelay: notUsed,
  };
  const player = makeClickPlayer(clock, page);
  return {
    // Draws frames for this long.
    play(seconds: number, tempos: number[]) {
      const until = page + seconds;
      let beats: readonly number[] = [];
      for (; page < until; page += FRAME_SECONDS) {
        beats = player.moveTo(page, metronomesAt(...tempos));
      }
      return beats;
    },
    // The page draws nothing for this long.
    freeze: (seconds: number) => {
      page += seconds;
    },
    stop: () => {
      player.stop();
    },
    heard: () => clicks.filter((at) => at <= now()).map((at) => at - CLOCK_OFFSET),
  };
}

function gapsOf(times: readonly number[]): number[] {
  return times.slice(1).map((time, index) => time - (times[index] ?? 0));
}

test('clicks are exactly a beat apart, also when the page freezes for 300 ms', () => {
  const player = makeTestPlayer();
  player.play(1.9, [120]);
  player.freeze(0.3);
  player.play(2, [120]);

  const heard = player.heard();
  expect(heard).toHaveLength(9);
  for (const gap of gapsOf(heard)) expect(gap).toBeCloseTo(0.5, 6);
});

test('a new tempo counts from the frame it is set, with no beat lost or clicked twice', () => {
  for (let changeAt = 1; changeAt < 1.6; changeAt += 0.01) {
    const player = makeTestPlayer();
    player.play(changeAt, [120]);
    const beats = player.play(2, [200])[0] ?? 0;

    const heard = player.heard();
    // The first click is beat 0. A clock step may put one click a hair to either side of now.
    expect(Math.abs(heard.length - 1 - beats), String(changeAt)).toBeLessThan(1.05);
    expect(Math.min(...gapsOf(heard))).toBeGreaterThan(0.28);
    expect(Math.max(...gapsOf(heard))).toBeLessThan(0.52);
  }
});

test('a page busy for longer than the clicks booked goes on with one click, then on the beat', () => {
  const player = makeTestPlayer(0.001);
  player.play(1, [120]);
  player.freeze(5.2);
  player.play(1, [120]);

  const after = player.heard().filter((at) => at > 5);
  expect(after[0]).toBeCloseTo(6.2, 1);
  expect(after[1]).toBeCloseTo(6.5, 2);
  expect(after[2]).toBeCloseTo(7, 2);
});

test('each metronome clicks on its own beats, and Stop cancels all of them', () => {
  const player = makeTestPlayer(0.001);
  player.play(1.01, [60, 180]);
  player.stop();
  player.freeze(5);

  const heard = player.heard();
  expect(heard).toHaveLength(6);
  [0, 0, 1 / 3, 2 / 3, 1, 1].forEach((at, index) => {
    expect(heard[index]).toBeCloseTo(at, 6);
  });
});

test('a tempo from a file outside 30 to 1000 clicks at the nearest of the two', () => {
  const clicksAt = (bpm: number) => {
    const player = makeTestPlayer(0.001);
    player.play(4.1, [bpm]);
    return player.heard().length;
  };

  expect(clicksAt(100_000)).toBe(clicksAt(1000));
  expect(clicksAt(0)).toBe(clicksAt(30));
  expect(clicksAt(-90)).toBe(clicksAt(30));
});
