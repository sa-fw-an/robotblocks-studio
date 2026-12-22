import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listActionTemplates } from '../action-templates';

function makeProject(tops: BlockId[], blocks: Record<BlockId, ProjectBlock>): Project {
  return {
    format: 1,
    id: 'p',
    title: '',
    created: '',
    modified: '',
    app: '0.1.0',
    plugins: [{ name: 'logic', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top) => ({ top, x: 0, y: 0 })),
    blocks,
  };
}

test('each action gets a ready do, once for a name that is there twice', () => {
  const project = makeProject(['a', 'b', 'c'], {
    a: { name: 'logic.action', slots: { name: 'jump' } },
    b: { name: 'logic.start' },
    c: { name: 'logic.action', slots: { name: ' Jump ' } },
  });

  expect(listActionTemplates(project)).toEqual([{ name: 'logic.do', slots: { name: 'jump' } }]);
});

test('an action with a return inside, however deep, also gets a ready calc', () => {
  const project = makeProject(['a'], {
    a: { name: 'logic.action', slots: { name: 'double' }, inside: { do: 'b' } },
    b: { name: 'logic.print', next: 'c' },
    c: { name: 'logic.if', inside: { do: 'd' } },
    d: { name: 'logic.return' },
  });

  expect(listActionTemplates(project).map((block) => block.name)).toEqual([
    'logic.do',
    'logic.calc',
  ]);
});

test('an action with an empty name, or the name a plain do already has, gets nothing', () => {
  const project = makeProject(['a', 'b'], {
    a: { name: 'logic.action', slots: { name: ' ' } },
    b: { name: 'logic.action' },
  });

  expect(listActionTemplates(project)).toEqual([]);
});
