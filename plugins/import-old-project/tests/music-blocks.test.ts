import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

test('an old rhythm2 of 3 × 1/8 plays three eighth notes, since its second value is a note value', async () => {
  const blocks = [
    [0, ['rhythm2', {}], 0, 0, [null, 1, 2, null]],
    [1, ['number', { value: 3 }], 0, 0, [0]],
    [2, ['divide', {}], 0, 0, [0, 3, 4]],
    [3, ['number', { value: 1 }], 0, 0, [2]],
    [4, ['number', { value: 8 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('rhythm.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.rhythm', slots: { count: 3, value: '1/8' } });
});

test('an old noise name, saved as noise2, becomes our brown noise', async () => {
  const blocks = [
    [0, ['playnoise', {}], 0, 0, [null, 1, null]],
    [1, ['noisename', { value: 'noise2' }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('noise.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'drums.play-noise', slots: { noise: 'brown-noise' } });
});

// An old pitch block whose name is a number to pitch of 19 (G5), with this octave block.
function pitchOfNumber(octaveBlock: unknown[]): unknown[] {
  return [
    [0, ['pitch', {}], 0, 0, [null, 1, 3, null]],
    [1, ['number2pitch', {}], 0, 0, [0, 2]],
    [2, ['number', { value: 19 }], 0, 0, [1]],
    octaveBlock,
  ];
}

test('an old number to pitch in a pitch gives only its name, so the pitch plays in the given octave', async () => {
  const blocks = pitchOfNumber([3, ['number', { value: 4 }], 0, 0, [0]]);

  const { project } = await openAsProject('number.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.pitch', slots: { pitch: { block: 'b1n' } } });
  expect(project.blocks.b1n).toEqual({
    name: 'music.pitch-as',
    slots: { pitch: { block: 'b1' }, as: 'alphabet' },
  });
});

test('an old number to pitch joins a worked-out octave by its name alone', async () => {
  const blocks = pitchOfNumber([3, ['namedbox', { value: 'octave' }], 0, 0, [0]]);

  const { project } = await openAsProject('number.tb', JSON.stringify(blocks));

  expect(project.blocks.b1o?.slots).toEqual({ left: { block: 'b1n' }, right: { block: 'b3' } });
});

test('the old 50 cents transpose moves by a ratio, since our semitone transpose takes whole semitones', async () => {
  const blocks = [
    [0, ['settransposition', {}], 0, 0, [null, 1, null, null]],
    [1, ['divide', {}], 0, 0, [0, 2, 3]],
    [2, ['number', { value: 50 }], 0, 0, [1]],
    [3, ['number', { value: 100 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('cents.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({
    name: 'music.ratio-transpose',
    slots: { ratio: 2 ** (0.5 / 12) },
  });
});

test('an old transpose by whole semitones stays our semitone transpose', async () => {
  const blocks = [
    [0, ['settransposition', {}], 0, 0, [null, 1, null, null]],
    [1, ['number', { value: 2 }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('semitones.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.transpose', slots: { semitones: 2 } });
});

test('the older rhythm block still reads its second value as the bottom of a fraction', async () => {
  const blocks = [
    [0, ['rhythm', {}], 0, 0, [null, 1, 2, null]],
    [1, ['number', { value: 3 }], 0, 0, [0]],
    [2, ['number', { value: 8 }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('rhythm.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.rhythm', slots: { count: 3, value: '1/8' } });
});

test('an old ppp, saved as a set synth volume holder of 10, becomes our instrument volume for', async () => {
  const blocks = [
    [0, 'setsynthvolume2', 0, 0, [null, 1, 2, null, 3]],
    [1, ['voicename', { value: 'electronic synth' }], 0, 0, [0]],
    [2, ['number', { value: 10 }], 0, 0, [0]],
    [3, 'hidden', 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('ppp.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toMatchObject({
    name: 'music.instrument-volume-for',
    slots: { instrument: 'sound.electronic-synth', volume: 10 },
  });
});

test('an old pitch whose octave is a word becomes our relative pitch', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['pitch', {}], 0, 0, [0, 2, 3, null]],
    [2, ['solfege', { value: 'fa♯' }], 0, 0, [1]],
    [3, ['text', { value: 'next' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('relative.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'music.relative-pitch',
    slots: { name: 'fa#', octave: 'next' },
  });
});

test('an old pitch with an East Indian name becomes our pitch, which reads that name', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['pitch', {}], 0, 0, [0, 2, 3, null]],
    [2, ['eastindiansolfege', { value: 'pa' }], 0, 0, [1]],
    [3, ['number', { value: 5 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('sargam.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'music.pitch',
    slots: { pitch: { name: 'pa', octave: 5 } },
  });
});
