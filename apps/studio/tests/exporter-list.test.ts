import type { PlainObject } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { startTestBase } from './test-base';

const WORDS = import.meta.glob<PlainObject>('../../../plugins/export-*/text/en.json', {
  eager: true,
  import: 'default',
});

test('each exporter is in the Export list, with English words, for its own kind of file', async () => {
  const files = [
    ['export-abc.abc', 'abc', 'text/vnd.abc'],
    ['export-lilypond.lilypond', 'ly', 'text/x-lilypond'],
    ['export-midi.midi', 'mid', 'audio/midi'],
    ['export-musicxml.musicxml', 'musicxml', 'application/vnd.recordare.musicxml+xml'],
    ['export-wav.wav', 'wav', 'audio/wav'],
    ['export-video.mp4', 'mp4', 'video/mp4'],
  ].map(([name = '', extension, mimeType]) => ({
    name,
    plugin: name.replace(/\..*/, ''),
    extension,
    mimeType,
  }));
  const { kernel } = await startTestBase(files.map(({ plugin }) => plugin));

  for (const { name, plugin, extension, mimeType } of files) {
    const label = `${plugin}.label`;
    expect(kernel.registry.exporters.get(name), name).toMatchObject({ label, extension, mimeType });
    expect(WORDS[`../../../plugins/${plugin}/text/en.json`]?.label, name).toMatch(/./);
  }
});
