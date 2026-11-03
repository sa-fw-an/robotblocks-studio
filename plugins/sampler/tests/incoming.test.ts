import { expect, test } from 'vitest';
import { defineBlock } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import sampleInstrumentBlock from '../blocks/sample-instrument';
import { adjustIncoming } from '../incoming';
import { samplerProject } from './start-sampler';

// A stand-in for the music plugin's block that plays an instrument by name.
const PLAY_WITH = defineBlock({
  name: 'play-with',
  palette: 'test',
  shape: 'command',
  slots: { instrument: { type: 'sound.instrument', default: 'piano' } },
});

function findBlock(fullName: string) {
  return fullName === 'test.play-with' ? PLAY_WITH : sampleInstrumentBlock;
}

function voiceProject(name: string, played: string): Project {
  const project = samplerProject([{ name: 'sampler.sample-instrument', slots: { name } }]);
  const player = { name: 'test.play-with', slots: { instrument: played } };
  return { ...project, blocks: { ...project.blocks, p1: player } };
}

function sampleIdOf(project: Project): string {
  const entry = Object.entries(project.blocks).find(
    ([, block]) => block.name === 'sampler.sample-instrument',
  );
  return entry?.[0] ?? '';
}

test('an incoming sample whose name the project uses gets the first free name, and its players follow', () => {
  const incoming = voiceProject('My Voice', 'sampler.my-voice');

  const changes = adjustIncoming({
    way: 'merge',
    project: voiceProject('My Voice', 'piano'),
    incoming,
    assetIds: new Map(),
    findBlock,
  });

  expect(changes.slots).toEqual([
    { block: sampleIdOf(incoming), slot: 'name', value: 'My Voice1' },
    { block: 'p1', slot: 'instrument', value: 'sampler.my-voice1' },
  ]);
});

test('an incoming sample with a free name keeps it, and so do its players', () => {
  const changes = adjustIncoming({
    way: 'merge',
    project: voiceProject('Drum', 'piano'),
    incoming: voiceProject('My Voice', 'sampler.my-voice'),
    assetIds: new Map(),
    findBlock,
  });

  expect(changes.slots).toEqual([]);
});
