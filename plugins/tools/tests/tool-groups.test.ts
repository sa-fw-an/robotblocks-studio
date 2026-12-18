import { expect, test } from 'vitest';
import contents from '../main';
import en from '../text/en.json';

test('the tools plugin adds the tool groups in the order the tools list shows them', () => {
  const groups = (contents.toolGroups ?? []).map((group) => [group.name, group.title]);

  expect(groups).toEqual([
    ['make', 'tools.groups.make'],
    ['pitch', 'tools.groups.pitch'],
    ['time', 'tools.groups.time'],
    ['sound', 'tools.groups.sound'],
    ['check', 'tools.groups.check'],
    ['bring', 'tools.groups.bring'],
    ['project', 'tools.groups.project'],
  ]);
});

test('each tool group has its words', () => {
  expect(Object.values(en.groups)).toEqual([
    'Make music',
    'Pitch and scales',
    'Time',
    'Sound',
    'See and check',
    'Bring things in',
    'Project',
  ]);
});
