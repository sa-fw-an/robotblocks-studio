import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import { STACK_SOUND_ITEMS, isStackSilent, threadMixVolume } from '../stack-sound';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const STARTS = { s1: { name: 'logic.start' }, s2: { name: 'logic.start' } };

function projectWith(pluginData: Project['pluginData']): Project {
  return { ...EMPTY_PROJECT, id: 'p', pluginData, blocks: STARTS };
}

function findItem(name: string) {
  const item = STACK_SOUND_ITEMS.find((found) => found.name === name);
  if (item === undefined) throw new Error(`No ${name} item`);
  return item;
}

function playOneNote(pluginData: Project['pluginData']) {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }])],
    pluginData,
    blocks: STARTS,
  });
  runBlock(note, world, { value: '1/4' });
  return world;
}

test('a note in a muted stack books no sound but still says it played', () => {
  const world = playOneNote({ music: { muted: ['s1'], soloed: [] } });

  expect(world.sound.notes).toEqual([]);
  expect(world.sent.map((message) => message.name)).toEqual(['music.notePlayed']);
});

test('a note books no sound while another stack is soloed', () => {
  const world = playOneNote({ music: { muted: [], soloed: ['s2'] } });

  expect(world.sound.notes).toEqual([]);
});

test('a note in the soloed stack still sounds', () => {
  const world = playOneNote({ music: { muted: [], soloed: ['s1'] } });

  expect(world.sound.notes).toHaveLength(1);
});

test('a soloed Start that was deleted silences nothing', () => {
  expect(isStackSilent(projectWith({ music: { muted: [], soloed: ['gone'] } }), 's1')).toBe(false);
});

test('Mute in the menu mutes the stack, and choosing it again unmutes it', () => {
  const mute = findItem('mute');
  const project = projectWith({});

  const step = mute.act(project, 's1');

  expect(step.changes).toEqual([
    { kind: 'setPluginData', plugin: 'music', after: { muted: ['s1'], soloed: [] } },
  ]);
  const muted = projectWith({ music: { muted: ['s1'], soloed: [] } });
  expect(mute.isTicked?.(muted, 's1')).toBe(true);
  expect(mute.act(muted, 's1').changes[0]).toMatchObject({ after: { muted: [], soloed: [] } });
});

test('Solo is ticked only on the Start that is soloed', () => {
  const solo = findItem('solo');
  const project = projectWith({ music: { muted: [], soloed: ['s2'] } });

  expect(solo.isTicked?.(project, 's2')).toBe(true);
  expect(solo.isTicked?.(project, 's1')).toBe(false);
});

test('another plugin’s sound in a muted stack plays at volume 0, whatever its slider says', () => {
  const pluginData = { music: { muted: ['s1'], soloed: [], stackVolumes: { s1: 40 } } };

  expect(threadMixVolume(playOneNote(pluginData).ctx)).toBe(0);
});
