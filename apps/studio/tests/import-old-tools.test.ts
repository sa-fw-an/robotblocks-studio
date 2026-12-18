import { expect, test } from 'vitest';
import { openAsProject } from '../../../plugins/import-old-project/tests/old-files';
import { startTestBase } from './test-base';

const PLUGINS = ['logic', 'stage', 'turtle', 'sound', 'music', 'drums', 'tools'];
const TOOL_PLUGINS = ['rhythm-maker', 'meter-tool', 'temperament', 'sampler', 'timbre'];

// Each in the shape the old app's own tests save it: a tool block under a start, and tool blocks on top.
const OLD_TOOLS = [
  [0, ['start', {}], 100, 100, [null, 1, null]],
  [1, 'rhythmruler2', 0, 0, [0, 2, 6]],
  [2, 'setdrum', 0, 0, [1, 3, 4, null]],
  [3, ['drumname', { value: 'kick drum' }], 0, 0, [2]],
  [4, 'rhythm2', 0, 0, [2, 5, null, null]],
  [5, ['number', { value: 2 }], 0, 0, [4]],
  [6, 'hiddennoflow', 0, 0, [1, null]],
  [10, ['meterwidget', { collapsed: true }], 300, 0, [null, 11, null]],
  [11, 'meter', 0, 0, [10, 12, 13, null]],
  [12, ['number', { value: 3 }], 0, 0, [11]],
  [13, ['number', { value: 0.25 }], 0, 0, [11]],
  [20, 'temperament', 300, 200, [null, 21, 22, null]],
  [21, ['temperamentname', { value: 'just intonation' }], 0, 0, [20]],
  [22, 'pitch', 0, 0, [20, 23, 24, null]],
  [23, ['notename', { value: 'C' }], 0, 0, [22]],
  [24, ['number', { value: 4 }], 0, 0, [22]],
  [30, 'sampler', 300, 400, [null, 31, null]],
  [31, 'settimbre', 0, 0, [30, 32, null, null]],
  [32, ['customsample', { value: ['', '', 'do', 4] }], 0, 0, [31, null, 33, 34]],
  [33, ['solfege', { value: 'do' }], 0, 0, [32]],
  [34, ['number', { value: 4 }], 0, 0, [32]],
  [40, ['timbre', {}], 600, 0, [null, 41, 42, null]],
  [41, ['text', { value: 'custom' }], 0, 0, [40]],
  [42, 'amsynth', 0, 0, [40, 43, null]],
  [43, ['number', { value: 2 }], 0, 0, [42]],
];

test('old tool blocks open with every block where our rules allow it, none breaking a shape rule', async () => {
  const { project } = await openAsProject('old-tools.tb', JSON.stringify(OLD_TOOLS));
  const base = await startTestBase([...PLUGINS, ...TOOL_PLUGINS]);

  const problems = base.program.open(JSON.stringify(project));

  expect(problems).toEqual([]);
  expect(project.stacks.map((stack) => project.blocks[stack.top]?.name)).toEqual([
    'logic.start',
    'meter-tool.meter',
    'temperament.temperament',
    'sampler.sampler',
    'timbre.timbre',
    'rhythm-maker.rhythm-maker',
  ]);
});
