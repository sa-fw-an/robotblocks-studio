import type { PlainValue, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import { makeMixStep, mixVolumeOf, savedMixVolume } from '../mix-volumes';
import { STACK_SOUND_ITEMS } from '../stack-sound';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

const STARTS = { s1: { name: 'logic.start' }, s2: { name: 'logic.start' } };

function projectWith(music?: PlainValue): Project {
  const project = { ...EMPTY_PROJECT, blocks: STARTS };
  return music === undefined ? project : { ...project, pluginData: { music } };
}

function musicAfter(project: Project, stack: string | null, volume: number) {
  const change = makeMixStep(project, { stack, volume }).changes[0];
  return change?.kind === 'setPluginData' ? change.after : undefined;
}

function bookOneNote(music?: PlainValue) {
  const pluginData = projectWith(music).pluginData;
  const mouths = [mouthOf([pitch, { pitch: { name: 'sol', octave: 4 } }])];
  const world = makeFakeWorld({ mouths, pluginData, blocks: STARTS });
  runBlock(note, world, { value: '1/4' });
  return world.sound.notes;
}

test("a note is booked with its stack's volume times the whole song's", () => {
  expect(bookOneNote({ stackVolumes: { s1: 50 }, songVolume: 50 })).toEqual([
    expect.objectContaining({ mixVolume: 25, volume: 50 }),
  ]);
});

test('a note of a stack nobody turned down is booked with no mix at all', () => {
  expect(bookOneNote()[0]).not.toHaveProperty('mixVolume');
  expect(bookOneNote({ stackVolumes: { s2: 50 } })[0]).not.toHaveProperty('mixVolume');
});

test('a volume is saved next to the mutes, and full again leaves the data as it was', () => {
  const muted = { muted: ['s2'], soloed: [] };

  const turnedDown = musicAfter(projectWith(muted), 's1', 30);
  expect(turnedDown).toEqual({ ...muted, stackVolumes: { s1: 30 } });
  expect(musicAfter(projectWith(turnedDown), 's1', 100)).toEqual(muted);
  expect(musicAfter(projectWith({ songVolume: 30 }), null, 100)).toBeUndefined();
});

test('saving a volume drops the volumes of deleted stacks', () => {
  const project = projectWith({ stackVolumes: { gone: 10, s2: 20 } });

  expect(musicAfter(project, 's1', 30)).toEqual({ stackVolumes: { s2: 20, s1: 30 } });
});

test('Mute in the menu keeps the volumes', () => {
  const mute = STACK_SOUND_ITEMS.find((item) => item.name === 'mute');
  const project = projectWith({ stackVolumes: { s1: 30 }, songVolume: 80 });

  expect(mute?.act(project, 's1').changes[0]).toMatchObject({
    after: { muted: ['s1'], stackVolumes: { s1: 30 }, songVolume: 80 },
  });
});

test.each([
  ['a word', 'loud', 100],
  ['too much', 900, 100],
  ['less than nothing', -5, 0],
])('a file that says %s is put right', (_what, volume, expected) => {
  expect(savedMixVolume(projectWith({ stackVolumes: { s1: volume } }), 's1')).toBe(expected);
  expect(savedMixVolume(projectWith({ stackVolumes: [volume] }), 's1')).toBe(100);
});

test('a slider being dragged counts before it is saved, for its own stack only', () => {
  const project = projectWith({ stackVolumes: { s1: 50, s2: 50 } });
  const dragged = { stack: 's1', volume: 10 };

  expect(mixVolumeOf(project, 's1', dragged)).toBe(10);
  expect(mixVolumeOf(project, 's2', dragged)).toBe(50);
  expect(mixVolumeOf(project, 's2', { stack: null, volume: 50 })).toBe(25);
});
