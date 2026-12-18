import { choicesNow } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import pitch from '../blocks/pitch';
import temperamentLength from '../blocks/temperament-length';
import { TEMPERAMENT_SETTING } from '../settings';
import { makeTuningService } from '../tuning-service';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, runBlock } from './fake-world';

const C4_HZ = 440 * 2 ** (-9 / 12);
const TRITAVE = { name: 'tritave', ratios: '1/1 3/2 2/1', octave: '3/1' };

function projectWith(settings: Project['settings'], blocks: Project['blocks'] = {}): Project {
  const { api } = makeFakeApi();
  return {
    ...api.program.read(),
    settings,
    blocks,
    pluginData: { music: { temperaments: [TRITAVE] } },
  };
}

test('the temperament setting lists the project’s named temperaments after music’s own', () => {
  const choices = choicesNow(TEMPERAMENT_SETTING, projectWith({}));

  expect(choices.at(-1)).toBe('tritave');
  expect(choices).toContain('custom');
});

test('a temperament setting naming a named temperament plays its steps', () => {
  const world = makeFakeWorld({
    settings: { temperament: 'tritave' },
    pluginData: { music: { temperaments: [TRITAVE] } },
  });

  runBlock(pitch, world, { pitch: { name: 'C', octave: 5 } });

  expect(runBlock(temperamentLength, world)).toBe(3);
  expect(world.sound.notes[0]?.hz).toBeCloseTo(C4_HZ * 3, 6);
});

test('renaming changes each set-temperament naming it, and the setting, in the same changes', () => {
  const blocks = {
    b1: { name: 'music.set-temperament', slots: { temperament: { block: 'b2' } } },
    b2: { name: 'logic.text', slots: { value: 'tritave' } },
    b3: { name: 'logic.text', slots: { value: 'tritave' } },
  };
  const project = projectWith({ music: { temperament: 'tritave' } }, blocks);
  const { api } = makeFakeApi();
  api.program = { ...api.program, read: () => project };

  const changes = makeTuningService(api).renameTemperamentChanges('tritave', 'three');

  expect(changes?.slice(1)).toEqual([
    { kind: 'setSlot', id: 'b2', slot: 'value', before: 'tritave', after: 'three' },
    {
      kind: 'setSetting',
      plugin: 'music',
      setting: 'temperament',
      before: 'tritave',
      after: 'three',
    },
  ]);
});
