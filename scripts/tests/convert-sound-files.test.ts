import { expect, test } from 'vitest';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';

// A v3 file's blocks, written as v3 writes them: [id, name or [name, { value }], x, y, connections].
function convert(entries: unknown[]) {
  const blocks = readV3Blocks('test.tb', JSON.stringify(entries));
  return convertV3Project(blocks, 'p_test', 'Test');
}

const START = [0, ['start', {}], 0, 0, [null, 1, null]];
const SOUND_FILE = ['click.mp3', 'data:audio/mpeg;base64,AAAA'];

// v3's set instrument holding a custom sample of a file, recorded at this pitch name and octave.
function customSampleIn(pitch: string, octave: number) {
  return [
    START,
    [1, 'settimbre', 0, 0, [0, 2, null, null]],
    [2, 'customsample', 0, 0, [1, 3, 4, 5]],
    [3, ['audiofile', { value: SOUND_FILE }], 0, 0, [2]],
    [4, ['solfege', { value: pitch }], 0, 0, [2]],
    [5, ['number', { value: octave }], 0, 0, [2]],
  ];
}

test('v3’s custom sample becomes our sound file sample, and its audiofile is left out', () => {
  const { project, unsupported } = convert(customSampleIn('sol', 5));

  expect(project.blocks.b1).toEqual({
    name: 'music.set-instrument',
    slots: { instrument: { block: 'b2' } },
  });
  expect(project.blocks.b2).toEqual({
    name: 'sampler.custom-sample',
    slots: { pitch: 'G', octave: 5 },
  });
  expect(project.blocks.b3).toBeUndefined();
  expect(unsupported.size).toBe(0);
});

test('a custom sample’s sharps and flats become our sharp note names', () => {
  const sharp = convert(customSampleIn('fa♯', 4));
  const flat = convert(customSampleIn('si♭', 3));

  expect(sharp.project.blocks.b2?.slots).toEqual({ pitch: 'F#', octave: 4 });
  expect(flat.project.blocks.b2?.slots).toEqual({ pitch: 'A#', octave: 3 });
});

test('a project with a custom sample turns on the sampler and the plugins it needs', () => {
  const { project } = convert(customSampleIn('do', 4));

  expect(project.plugins.map((plugin) => plugin.name)).toEqual(
    expect.arrayContaining(['sound', 'music', 'tools', 'sampler']),
  );
});

test('a custom sample at a pitch our sample can’t name stays a placeholder', () => {
  const { unsupported } = convert(customSampleIn('do', 12));

  expect(unsupported.get('customsample')).toBe(1);
});

test('v3’s stop play becomes stop sound files', () => {
  const { project } = convert([START, [1, 'stopplayback', 0, 0, [0, null]]]);

  expect(project.blocks.b1).toEqual({ name: 'media.stop-sound-file' });
  expect(project.plugins.map((plugin) => plugin.name)).toContain('media');
});
