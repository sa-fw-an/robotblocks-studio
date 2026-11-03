import { expect, test } from 'vitest';
import { defineBlock } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { adjustIncoming } from '../incoming';

// A stand-in for the music plugin's block that plays an instrument by name.
const PLAY_WITH = defineBlock({
  name: 'play-with',
  palette: 'test',
  shape: 'command',
  slots: { instrument: { type: 'sound.instrument', default: 'piano' } },
});

function projectPlaying(instrument: string): Project {
  return {
    format: 1,
    id: 'p1',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'p1', x: 0, y: 0 }],
    blocks: { p1: { name: 'test.play-with', slots: { instrument } } },
  };
}

test("a sound file's instrument follows its file to the file's id in the project", () => {
  const changes = adjustIncoming({
    way: 'merge',
    project: projectPlaying('piano'),
    incoming: projectPlaying('media.file-a1'),
    assetIds: new Map([['a1', 'k7']]),
    findBlock: () => PLAY_WITH,
  });

  expect(changes.slots).toEqual([{ block: 'p1', slot: 'instrument', value: 'media.file-k7' }]);
});

test('an instrument that names no incoming file is left as it is', () => {
  const changes = adjustIncoming({
    way: 'paste',
    project: projectPlaying('piano'),
    incoming: projectPlaying('sound.piano'),
    assetIds: new Map([['a1', 'k7']]),
    findBlock: () => PLAY_WITH,
  });

  expect(changes.slots).toEqual([]);
});
