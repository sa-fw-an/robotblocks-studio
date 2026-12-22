import { INTRO_SEEN_KEY } from '@rbs/app';
import { expect, test } from 'vitest';
import { startsAtHome } from '../src/app/start-flow';
import { PRESET_KEY } from '../src/presets/preset-choice';

const LATER_VISIT = { [INTRO_SEEN_KEY]: true, [PRESET_KEY]: 'studio' };

test('a later visit starts at Home, and a first one with the intro', () => {
  expect(startsAtHome(LATER_VISIT, '')).toBe(true);
  expect(startsAtHome(LATER_VISIT, '?pseudo-languages')).toBe(true);
  expect(startsAtHome({}, '')).toBe(false);
});

test('a visit by a shared link goes straight to the window, where what the link says shows', () => {
  expect(startsAtHome(LATER_VISIT, '?id=rain-song')).toBe(false);
});
