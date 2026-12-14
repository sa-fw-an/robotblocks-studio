import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { canRestore, restoreStep } from '../restore-step';

function projectWith(parts: Partial<Project>): Project {
  const project: Project = {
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
    stacks: [],
    blocks: {},
  };
  return { ...project, ...parts };
}

test('the restore step takes the blocks now out and puts the saved blocks in', () => {
  const now = projectWith({
    stacks: [{ top: 'b1', x: 0, y: 0 }],
    blocks: { b1: { name: 'logic.start' } },
  });
  const saved = projectWith({
    stacks: [{ top: 'b2', x: 5, y: 5 }],
    blocks: { b2: { name: 'logic.start' } },
  });

  const kinds = restoreStep(now, saved).changes.map((change) => change.kind);

  expect(kinds).toEqual(['removeStack', 'removeBlock', 'addBlock', 'addStack']);
});

test('plugin data and settings change only where they differ', () => {
  const now = projectWith({
    pluginData: { logic: { boxes: 1 }, data: 'same' },
    settings: { music: { tempo: 90 } },
  });
  const saved = projectWith({ pluginData: { data: 'same' }, settings: { music: { tempo: 120 } } });

  const changes = restoreStep(now, saved).changes;

  expect(changes).toEqual([
    { kind: 'setPluginData', plugin: 'logic', before: { boxes: 1 }, after: undefined },
    { kind: 'setSetting', plugin: 'music', setting: 'tempo', before: 90, after: 120 },
  ]);
});

test('a save point from an older version of a plugin the project uses cannot be restored', () => {
  const now = projectWith({ plugins: [{ name: 'music', version: 2 }] });
  const saved = projectWith({ plugins: [{ name: 'music', version: 1 }] });

  expect(canRestore(now, saved)).toBe(false);
  expect(canRestore(now, now)).toBe(true);
});
