import { expect, test } from 'vitest';
import { readName } from '../../rooms/names.ts';

test.each([
  ['a zero-width space', '\u200b'],
  ['a filler letter', '\u3164'],
  ['an empty braille pattern', '\u2800'],
  ['only joiners', '\u200d\u200c'],
  ['only controls', '\n\t\u0007'],
])('a name of %s is no name', (_what, name) => {
  expect(readName({ name })).toBeUndefined();
});

test.each([
  ['a turned direction', '\u202egnirts', 'gnirts'],
  ['a direction set apart', '\u2067Ben\u2069', 'Ben'],
  ['a line break', 'Ben\nAda', 'BenAda'],
  ['spaces around it', ' Ben ', 'Ben'],
])('a name loses %s', (_what, name, kept) => {
  expect(readName({ name })).toBe(kept);
});

test.each([['श्री\u200dमान'], ['می\u200cخواهم'], ['👩\u200d🚀'], ['❤️'], ['!']])(
  'the name %s stays as it is',
  (name) => {
    expect(readName({ name })).toBe(name);
  },
);
