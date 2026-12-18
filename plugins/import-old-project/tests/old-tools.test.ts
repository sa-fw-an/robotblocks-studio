import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// The old tool blocks, in the shapes the old app's own tests save them.

test('an old tool block inside a start stack starts its own stack, as only a tool block opens a tool here', async () => {
  const blocks = [
    [0, ['start', {}], 100, 100, [null, 1, null]],
    [1, 'rhythmruler2', 40, 60, [0, 2, 9]],
    [2, 'setdrum', 0, 0, [1, 3, 4, null]],
    [3, ['drumname', { value: 'snare drum' }], 0, 0, [2]],
    [4, 'rhythm2', 0, 0, [2, 5, 6, null]],
    [5, ['number', { value: 1 }], 0, 0, [4]],
    [6, 'divide', 0, 0, [4, 7, 8]],
    [7, ['number', { value: 1 }], 0, 0, [6]],
    [8, ['number', { value: 1 }], 0, 0, [6]],
    [9, 'hiddennoflow', 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('rhythm-maker.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'logic.start' });
  expect(project.blocks.b1).toEqual({ name: 'rhythm-maker.rhythm-maker', inside: { do: 'b2' } });
  expect(project.stacks).toContainEqual({ top: 'b1', x: 40, y: 60 });
});

test('the old meter tool block opens our Meter tool with its meter block inside', async () => {
  const blocks = [
    [0, ['meterwidget', { collapsed: false }], 0, 0, [null, 1, 7]],
    [1, 'meter', 0, 0, [0, 2, 3, 6]],
    [2, ['number', { value: 3 }], 0, 0, [1]],
    [3, 'divide', 0, 0, [1, 4, 5]],
    [4, ['number', { value: 1 }], 0, 0, [3]],
    [5, ['number', { value: 4 }], 0, 0, [3]],
    [6, 'vspace', 0, 0, [1, null]],
    [7, 'hidden', 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('meter.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'meter-tool.meter', inside: { do: 'b1' } });
  expect(project.blocks.b1).toEqual({
    name: 'music.set-meter',
    slots: { beats: 3, value: '1/4' },
  });
});

test('the old temperament block names its temperament and starts from the pitch inside, as our set temperament does', async () => {
  const blocks = [
    [0, 'temperament', 0, 0, [null, 1, 2, 8]],
    [1, ['temperamentname', { value: 'equal19' }], 0, 0, [0]],
    [2, 'pitch', 0, 0, [0, 3, 4, 5]],
    [3, ['notename', { value: 'D' }], 0, 0, [2]],
    [4, ['number', { value: 4 }], 0, 0, [2]],
    [5, 'setkey2', 0, 0, [2, 6, 7, null]],
    [6, ['notename', { value: 'C' }], 0, 0, [5]],
    [7, ['modename', { value: 'major' }], 0, 0, [5]],
    [8, 'hiddennoflow', 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('temperament.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'temperament.temperament', inside: { do: 'b0t' } });
  expect(project.blocks.b0t).toEqual({
    name: 'music.set-temperament',
    slots: { temperament: 'equal-19', base: { name: 'D', octave: 4 } },
    next: 'b5',
  });
  expect(project.blocks.b2).toBeUndefined();
});

test('the custom sample of the old sampler becomes the sample instrument our Sampler tool edits', async () => {
  const blocks = [
    [0, 'sampler', 0, 0, [null, 1, 8]],
    [1, 'settimbre', 0, 0, [0, 2, 6, 7]],
    [2, ['customsample', { value: ['', '', 'do', 4] }], 0, 0, [1, 3, 4, 5]],
    [3, ['audiofile', { value: null }], 0, 0, [2]],
    [4, ['solfege', { value: 'sol' }], 0, 0, [2]],
    [5, ['number', { value: 3 }], 0, 0, [2]],
    [6, 'vspace', 0, 0, [1, null]],
    [7, 'hidden', 0, 0, [1, null]],
    [8, 'hiddennoflow', 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('sampler.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'sampler.sampler', inside: { do: 'b1' } });
  expect(project.blocks.b1).toEqual({
    name: 'sampler.sample-instrument',
    slots: { pitch: 'G', octave: 3 },
  });
  expect(Object.keys(project.blocks)).toEqual(['b1', 'b0']);
});

test('the old AI blocks open our Ask tool in the matching mode', async () => {
  const blocks = [
    [0, 'aimusic', 0, 0, [null, null]],
    [1, 'reflection', 0, 100, [null, null, null]],
    [2, 'aidebugger', 0, 200, [null, null, null]],
  ];

  const { project } = await openAsProject('ai.tb', JSON.stringify(blocks));

  expect([project.blocks.b0?.name, project.blocks.b1?.name, project.blocks.b2?.name]).toEqual([
    'ai.tune-maker',
    'ai.reflection',
    'ai.debugger',
  ]);
});
