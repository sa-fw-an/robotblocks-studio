import { expect, test } from 'vitest';
import { openProject, startTestBase } from './test-base';

// Saved by media version 1, whose image and play-sound-file started with an empty text.
const PROJECT = {
  format: 1,
  id: 'p_empty_files',
  title: 'Empty files',
  created: '2026-12-01T00:00:00Z',
  modified: '2026-12-01T00:00:00Z',
  app: '0.9.0',
  plugins: [{ name: 'media', version: 1 }],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    a1: { name: 'media.costume', slots: { size: 100, picture: { block: 'v1' } }, next: 'a2' },
    v1: { name: 'media.image', slots: { file: '' } },
    a2: { name: 'media.play-sound-file', slots: { file: '' } },
  },
};

test('an old project with empty file slots opens with no problems, the slots empty as before', async () => {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sound', 'media']);

  openProject(base, JSON.stringify(PROJECT));

  const blocks = base.program.read().blocks;
  expect([blocks.v1?.slots?.file, blocks.a2?.slots?.file]).toEqual([{ asset: '' }, { asset: '' }]);
});
