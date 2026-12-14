import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// An old note of 1/4 with one drum block in it, its drum name given by `drumBlock`.
function noteWithDrum(drumBlock: unknown[]): unknown[] {
  return [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['newnote', {}], 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 0.25 }], 0, 0, [1]],
    [3, ['playdrum', {}], 0, 0, [1, 4, null]],
    drumBlock,
  ];
}

test('a drum name our kit lacks becomes the kick drum, as the old app played it, and the report says so', async () => {
  const blocks = noteWithDrum([4, ['text', { value: 'box' }], 0, 0, [3]]);

  const { project, reportLines } = await openAsProject('box.tb', JSON.stringify(blocks));

  expect(project.blocks.b3?.slots).toEqual({ drum: 'kick' });
  expect(reportLines).toHaveLength(1);
  expect(reportLines?.[0]).toContain('played its kick drum for drum names it didn');
  expect(reportLines?.[0]).toMatch(/: box\.$/);
});

test('a drum name our kit has stays as it is, with nothing to report', async () => {
  const blocks = noteWithDrum([4, ['drumname', { value: 'snare drum' }], 0, 0, [3]]);

  const { project, reportLines } = await openAsProject('snare.tb', JSON.stringify(blocks));

  expect(project.blocks.b3?.slots).toEqual({ drum: 'snare' });
  expect(reportLines).toEqual([]);
});

test('a drum name worked out while running stays plugged in', async () => {
  const blocks = noteWithDrum([4, ['namedbox', { value: 'my drum' }], 0, 0, [3]]);

  const { project, reportLines } = await openAsProject('box-drum.tb', JSON.stringify(blocks));

  expect(project.blocks.b3?.slots).toEqual({ drum: { block: 'b4' } });
  expect(reportLines).toEqual([]);
});

test.each([
  ['snare hard', 'hard-snare'],
  ['snare soft', 'soft-snare'],
  ['snare roll', 'snare-roll'],
  ['heavy kick', 'heavy-kick'],
  ['tom hi', 'high-tom'],
  ['tom mid', 'mid-tom'],
  ['tom lo', 'low-tom'],
  ['cymbal closed', 'closed-hi-hat'],
  ['cymbal open', 'open-hi-hat'],
  ['cymbal pedal', 'pedal-hi-hat'],
  ['sonic cowbell', 'high-cow-bell'],
])('the old drum name %s becomes our %s, with nothing to report', async (oldName, drum) => {
  const blocks = noteWithDrum([4, ['drumname', { value: oldName }], 0, 0, [3]]);

  const { project, reportLines } = await openAsProject('drum.tb', JSON.stringify(blocks));

  expect(project.blocks.b3?.slots).toEqual({ drum });
  expect(reportLines).toEqual([]);
});

test('map pitch to drum comes in with its drum and the pitch inside it', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'mapdrum', 0, 0, [0, 2, 3, 6]],
    [2, ['drumname', { value: 'kick drum' }], 0, 0, [1]],
    [3, 'pitch', 0, 0, [1, 4, 5, null]],
    [4, ['solfege', { value: 'sol' }], 0, 0, [3]],
    [5, ['number', { value: 4 }], 0, 0, [3]],
    [6, 'hidden', 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('map.tb', JSON.stringify(blocks));

  const mapped = Object.values(project.blocks).find(
    (block) => block.name === 'drums.map-pitch-to-drum',
  );
  expect(mapped?.slots).toEqual({ drum: 'kick' });
  const inside = project.blocks[mapped?.inside?.do ?? ''];
  expect(inside).toMatchObject({
    name: 'music.pitch',
    slots: { pitch: { name: 'sol', octave: 4 } },
  });
});
