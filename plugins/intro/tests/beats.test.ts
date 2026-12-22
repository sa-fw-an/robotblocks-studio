// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { listBeats, playBeats } from '../beats';
import type { BeatAct } from '../beats';
import { listFilmSounds } from '../film-sounds';

const TITLE_LETTERS = 'RobotBlocksStudio'.length;

afterEach(() => {
  vi.useRealTimers();
});

function playWithFakeClock() {
  vi.useFakeTimers();
  const heard: BeatAct[] = [];
  playBeats(listBeats(TITLE_LETTERS), (act) => heard.push(act));
  return heard;
}

test('the first caption shows at 0.7 seconds and hides at 3.5 seconds', () => {
  const heard = playWithFakeClock();

  vi.advanceTimersByTime(699);
  expect(heard).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(heard).toEqual([{ kind: 'caption', caption: 'captions.quiet' }]);
  vi.advanceTimersByTime(2800);

  expect(heard.at(-1)).toEqual({ kind: 'hideCaption' });
});

test('the line under the title shows just after the last letter lands', () => {
  const heard = playWithFakeClock();

  vi.advanceTimersByTime(19649);
  expect(heard).not.toContainEqual({ kind: 'tagline' });
  vi.advanceTimersByTime(1);

  expect(heard.at(-1)).toEqual({ kind: 'tagline' });
});

test('the film ends at 21.5 seconds, after every caption', () => {
  const heard = playWithFakeClock();

  vi.advanceTimersByTime(21499);
  expect(heard).not.toContainEqual({ kind: 'end' });
  vi.advanceTimersByTime(1);

  expect(heard.at(-1)).toEqual({ kind: 'end' });
  expect(heard.filter((act) => act.kind === 'caption')).toHaveLength(5);
});

test('cancelling the beats stops the ones still to come', () => {
  vi.useFakeTimers();
  const heard: BeatAct[] = [];
  const cancel = playBeats(listBeats(TITLE_LETTERS), (act) => heard.push(act));

  vi.advanceTimersByTime(1000);
  cancel();
  vi.advanceTimersByTime(30000);

  expect(heard).toHaveLength(1);
});

test('each block sounds as it snaps, the drum as a drum, and the last chord comes after the title', () => {
  const sounds = listFilmSounds(TITLE_LETTERS);

  expect(sounds.slice(0, 4).map((sound) => sound.at)).toEqual([4300, 5600, 6300, 7000]);
  expect(sounds[3]?.isDrum).toBe(true);
  expect(sounds.at(-1)?.at).toBeCloseTo(19600);
});
