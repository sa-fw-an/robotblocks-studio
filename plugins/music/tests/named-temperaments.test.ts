import type { PlainValue, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import pitch from '../blocks/pitch';
import setTemperament from '../blocks/set-temperament';
import temperamentLength from '../blocks/temperament-length';
import {
  isTemperamentNameFree,
  namedTemperamentsChange,
  readNamedTemperaments,
} from '../named-temperaments';
import { STACK_SOUND_ITEMS } from '../stack-sound';
import { makeTuningService } from '../tuning-service';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, runBlock } from './fake-world';

const C4 = { name: 'C', octave: 4 };
const C4_HZ = 440 * 2 ** (-9 / 12);
const TRITAVE = { name: 'tritave', ratios: '1/1 3/2 2/1', octave: '3/1' };
const FIVE = { name: 'five', ratios: '1/1 9/8 5/4 3/2 5/3', octave: '2/1' };

function projectWith(music: PlainValue): Project {
  const { api } = makeFakeApi();
  return { ...api.program.read(), pluginData: { music } };
}

function tuningWith(music: PlainValue) {
  const { api } = makeFakeApi();
  const project = projectWith(music);
  api.program = { ...api.program, read: () => project };
  return makeTuningService(api);
}

test('named temperaments are read from music’s plugin data, in order', () => {
  const project = projectWith({ temperaments: [TRITAVE, FIVE] });

  expect(readNamedTemperaments(project).map(({ name }) => name)).toEqual(['tritave', 'five']);
});

test('an entry with a taken name, one of music’s names, or ratios music refuses is left out', () => {
  const broken = { name: 'broken', ratios: '1/1 5/4 9/8', octave: '2/1' };
  const project = projectWith({
    temperaments: [FIVE, { ...TRITAVE, name: 'five' }, { ...TRITAVE, name: 'just' }, broken, 7],
  });

  expect(readNamedTemperaments(project)).toEqual([FIVE]);
});

test('a name is free when it is new, not empty, has no space at either end, and is not music’s', () => {
  expect(isTemperamentNameFree('mine', [FIVE])).toBe(true);
  expect(isTemperamentNameFree('five', [FIVE])).toBe(false);
  expect(isTemperamentNameFree('custom', [])).toBe(false);
  expect(isTemperamentNameFree('equal-19', [])).toBe(false);
  expect(isTemperamentNameFree(' mine', [])).toBe(false);
  expect(isTemperamentNameFree('  ', [])).toBe(false);
});

test('saving the list keeps music’s other plugin data, like muted stacks', () => {
  const project = projectWith({ muted: ['s1'], soloed: [] });

  expect(namedTemperamentsChange(project, [FIVE])).toEqual({
    kind: 'setPluginData',
    plugin: 'music',
    before: { muted: ['s1'], soloed: [] },
    after: { muted: ['s1'], soloed: [], temperaments: [FIVE] },
  });
});

test('muting a stack keeps the named temperaments in music’s plugin data', () => {
  const project = {
    ...projectWith({ temperaments: [FIVE] }),
    blocks: { s1: { name: 'logic.start' } },
  };
  const mute = STACK_SOUND_ITEMS.find((item) => item.name === 'mute');

  const step = mute?.act(project, 's1');

  expect(step?.changes[0]).toMatchObject({ after: { temperaments: [FIVE], muted: ['s1'] } });
});

test('set-temperament with a named temperament plays its steps, repeating at its octave', () => {
  const world = makeFakeWorld({ pluginData: { music: { temperaments: [TRITAVE] } } });
  runBlock(setTemperament, world, { temperament: 'tritave', base: C4 });

  runBlock(pitch, world, { pitch: { name: 'C', octave: 5 } });

  expect(runBlock(temperamentLength, world)).toBe(3);
  expect(world.sound.notes[0]?.hz).toBeCloseTo(C4_HZ * 3, 6);
});

test('set-temperament with a name the project doesn’t have fails', () => {
  const world = makeFakeWorld();

  expect(() => runBlock(setTemperament, world, { temperament: 'nope', base: C4 })).toThrow(
    FakeFailure,
  );
});

test('the tuning service lists the named temperaments and reads each as people write it', () => {
  const tuning = tuningWith({ temperaments: [TRITAVE, FIVE] });

  expect(tuning.namedTemperaments()).toEqual(['tritave', 'five']);
  expect(tuning.customTemperament('tritave')).toEqual({
    ratios: ['1/1', '3/2', '2/1'],
    octave: '3/1',
  });
  expect(tuning.ratiosOf('five')).toHaveLength(5);
  expect(tuning.baseHertz('tritave', C4)).toBeCloseTo(C4_HZ, 6);
});

test('changing a named temperament replaces only it, in one setPluginData change', () => {
  const tuning = tuningWith({ temperaments: [TRITAVE, FIVE] });

  const changes = tuning.customTemperamentChanges('five', {
    ratios: ['1/1', '3/2'],
    octave: '2/1',
  });

  expect(changes).toEqual([
    {
      kind: 'setPluginData',
      plugin: 'music',
      before: { temperaments: [TRITAVE, FIVE] },
      after: { temperaments: [TRITAVE, { name: 'five', ratios: '1/1 3/2', octave: '2/1' }] },
    },
  ]);
});

test('a new named temperament is added last; a taken name or a broken list adds none', () => {
  const tuning = tuningWith({ temperaments: [FIVE] });
  const custom = { ratios: ['1/1', '3/2', '2/1'], octave: '3/1' };

  const changes = tuning.newTemperamentChanges('tritave', custom);

  expect(changes?.[0]).toMatchObject({ after: { temperaments: [FIVE, TRITAVE] } });
  expect(tuning.newTemperamentChanges('five', custom)).toBeUndefined();
  expect(tuning.newTemperamentChanges('equal', custom)).toBeUndefined();
  expect(tuning.newTemperamentChanges('new', { ratios: ['1/1', '3/1'], octave: '2/1' })).toBe(
    undefined,
  );
});

test('renaming keeps the steps and the place in the list; a taken name renames nothing', () => {
  const tuning = tuningWith({ temperaments: [TRITAVE, FIVE] });

  const changes = tuning.renameTemperamentChanges('tritave', 'three');

  expect(changes?.[0]).toMatchObject({
    after: { temperaments: [{ ...TRITAVE, name: 'three' }, FIVE] },
  });
  expect(tuning.renameTemperamentChanges('tritave', 'five')).toBeUndefined();
  expect(tuning.renameTemperamentChanges('nope', 'other')).toBeUndefined();
});
