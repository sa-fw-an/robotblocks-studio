import { expect, test } from 'vitest';
import { START_MOUTH, defineBlock, mouthsOf } from '../src/index';

test('a Start has one mouth, do; a holder has the mouths it lists; a command has none', () => {
  const start = defineBlock({ name: 'go', palette: 'p', shape: 'start', trigger: 'play' });
  const holder = defineBlock({
    name: 'if',
    palette: 'p',
    shape: 'holder',
    mouths: ['then', 'else'],
    run: () => undefined,
  });
  const command = defineBlock({ name: 'say', palette: 'p', shape: 'command' });

  expect(mouthsOf(start)).toEqual([START_MOUTH]);
  expect(START_MOUTH).toBe('do');
  expect(mouthsOf(holder)).toEqual(['then', 'else']);
  expect(mouthsOf(command)).toEqual([]);
});
