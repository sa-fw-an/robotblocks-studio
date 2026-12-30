import type { PlainObject } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { startTestBase } from './test-base';

const WORDS = import.meta.glob<PlainObject>('../../../plugins/export-*/text/en.json', {
  eager: true,
  import: 'default',
});

test.each([
  ['export-abc.abc', 'abc', 'text/vnd.abc'],
  ['export-lilypond.lilypond', 'ly', 'text/x-lilypond'],
  ['export-midi.midi', 'mid', 'audio/midi'],
  ['export-musicxml.musicxml', 'musicxml', 'application/vnd.recordare.musicxml+xml'],
  ['export-wav.wav', 'wav', 'audio/wav'],
  ['export-video.mp4', 'mp4', 'video/mp4'],
])('%s is in the Export list, with English words, for .%s files', async (name, ending, type) => {
  const [plugin = ''] = name.split('.');
  const { kernel } = await startTestBase([plugin]);

  const exporter = kernel.registry.exporters.get(name);

  expect(exporter).toMatchObject({
    label: `${plugin}.label`,
    extension: ending,
    mimeType: type,
  });
  expect(WORDS[`../../../plugins/${plugin}/text/en.json`]?.label).toMatch(/./);
});
