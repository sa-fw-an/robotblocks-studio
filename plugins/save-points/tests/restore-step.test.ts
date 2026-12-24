import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { restoreStep } from '../restore-step';

function projectWith(parts: Partial<Project>): Project {
  return { ...EMPTY_PROJECT, ...parts };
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

test('what is the same in both projects is left alone', () => {
  const same = { top: 'b1', x: 0, y: 0 };
  const start = { name: 'logic.start' };
  const now = projectWith({
    stacks: [same, { top: 'b2', x: 5, y: 5 }],
    blocks: { b1: start, b2: { name: 'logic.print', slots: { words: 'new' } } },
  });
  const saved = projectWith({
    stacks: [same, { top: 'b2', x: 5, y: 5 }],
    blocks: { b1: start, b2: { name: 'logic.print', slots: { words: 'old' } } },
  });

  const changes = restoreStep(now, saved).changes;

  expect(changes.map((change) => change.kind)).toEqual(['removeBlock', 'addBlock']);
});

test('stacks in another order all go out and come back, in the saved order', () => {
  const [first, second] = [
    { top: 'b1', x: 0, y: 0 },
    { top: 'b2', x: 5, y: 5 },
  ];
  const blocks = { b1: { name: 'logic.start' }, b2: { name: 'logic.start' } };
  const now = projectWith({ stacks: [first, second], blocks });
  const saved = projectWith({ stacks: [second, first], blocks });

  expect(restoreStep(now, saved).changes).toEqual([
    { kind: 'removeStack', index: 1, stack: second },
    { kind: 'removeStack', index: 0, stack: first },
    { kind: 'addStack', index: 0, stack: second },
    { kind: 'addStack', index: 1, stack: first },
  ]);
});
