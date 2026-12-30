import { expect, test } from 'vitest';
import { defineBlock } from '@rbs/plugin-api';
import type { IncomingWay, Project } from '@rbs/plugin-api';
import { adjustIncoming } from '../incoming';
import { TIMBRE_BLOCKS } from '../timbre-blocks';
import { timbreProject } from './start-timbre';

// A stand-in for the music plugin's block that plays an instrument by name.
const PLAY_WITH = defineBlock({
  name: 'play-with',
  palette: 'test',
  shape: 'command',
  slots: { instrument: { type: 'sound.instrument', default: 'piano' } },
});

function findBlock(fullName: string) {
  return fullName === 'test.play-with' ? PLAY_WITH : TIMBRE_BLOCKS[fullName];
}

// A timbre named "Bell" and a block that plays it, or one that plays another instrument.
function incomingWith(instrument: string): Project {
  const project = timbreProject('Bell');
  const player = { name: 'test.play-with', slots: { instrument } };
  return { ...project, blocks: { ...project.blocks, p1: player } };
}

function adjust(project: Project, incoming: Project, way: IncomingWay = 'merge') {
  return adjustIncoming({ way, project, incoming, assetIds: new Map(), findBlock }).slots;
}

test('an incoming timbre whose name the project uses gets the first free name, and its players follow', () => {
  const slots = adjust(timbreProject('Bell'), incomingWith('timbre.bell'), 'paste');

  expect(slots).toEqual([
    { block: 'top', slot: 'name', value: 'Bell1' },
    { block: 'p1', slot: 'instrument', value: 'timbre.bell1' },
  ]);
});

test('an incoming timbre with a free name keeps it', () => {
  expect(adjust(timbreProject('Drone'), incomingWith('timbre.bell'))).toEqual([]);
});

test("an incoming player of the project's own timbre keeps playing it", () => {
  const incoming = incomingWith('timbre.organ');
  const project = timbreProject('Organ');

  expect(
    adjust(project, { ...incoming, blocks: { p1: incoming.blocks.p1 ?? { name: '' } } }),
  ).toEqual([]);
});

test('an incoming timbre with a block plugged into its name is left as it is', () => {
  const incoming = timbreProject('Bell');
  const top = incoming.blocks.top ?? { name: '' };
  const plugged = { ...top, slots: { ...top.slots, name: { block: 'w1' } } };

  expect(adjust(incoming, { ...incoming, blocks: { ...incoming.blocks, top: plugged } })).toEqual(
    [],
  );
});
