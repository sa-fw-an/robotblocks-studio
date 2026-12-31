import { expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { readKeys, readTempo } from '../read-setup';
import { isTempo } from './is-tempo';
import { KEYBOARD_TEMPLATES } from '../templates';
import { PITCHES } from './pitches-stand-in';

const C4 = 48;

// The blocks in a palette template's mouth, as the tool finds them in its tool block.
function setupIn(templateName: string): FoundBlock[] {
  const template = KEYBOARD_TEMPLATES.find((each) => each.name === templateName);
  const inside = template?.block.inside?.do ?? [];
  return inside.map(({ name, slots }, index) => ({
    id: `b${String(index)}`,
    block: { name, slots },
  }));
}

function semitonesOfKeys(templateName: string): (number | undefined)[] {
  return readKeys(setupIn(templateName), PITCHES).map((key) =>
    key.kind === 'pitch' ? key.semitone - C4 : undefined,
  );
}

test('the palette music keyboard has the keys do to sol, at tempo 90 in 4/4', () => {
  const setup = setupIn('music-keyboard');

  expect(semitonesOfKeys('music-keyboard')).toEqual([0, 2, 4, 5, 7]);
  expect(readTempo(setup, isTempo)).toBe(90);
  expect(setup.map(({ block }) => block)).toContainEqual({
    name: 'music.set-meter',
    slots: { beats: 4, value: '1/4' },
  });
});

test('the chromatic keyboard has every key from C4 up to C5', () => {
  expect(semitonesOfKeys('chromatic-keyboard')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});
