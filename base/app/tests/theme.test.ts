import { expect, test } from 'vitest';
import { blockColorVariables, uiColorVariable } from '../src/index';

test('a block colour name becomes one CSS variable each for fill, stroke and highlight', () => {
  expect(blockColorVariables('logic.flow')).toEqual({
    fill: '--block-logic-flow-fill',
    stroke: '--block-logic-flow-stroke',
    highlight: '--block-logic-flow-highlight',
  });
});

test('a window colour name becomes a ui CSS variable', () => {
  expect(uiColorVariable('focus')).toBe('--ui-focus');
});
