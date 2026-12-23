import { expect, test } from 'vitest';
import { programOutline } from '../program-outline';
import { MELODY } from './test-project';

test('the outline shows each block with its slots, mouths indented, and stacks apart', () => {
  expect(programOutline(MELODY)).toBe(
    [
      'logic.start',
      '  do:',
      '    logic.repeat times=(logic.random min=1 max=4)',
      '      do:',
      '        music.note value="1/4"',
      '        music.note',
      '',
      'turtle.forward steps=100',
    ].join('\n'),
  );
});
