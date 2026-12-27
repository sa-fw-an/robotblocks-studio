import type { LogicActionsService } from '../../../plugins/logic/services';
import { expect, test } from 'vitest';
import { openProject, startTestBase } from './test-base';

const BLOCKS = {
  s1: { name: 'logic.start', inside: { do: 'd1' } },
  d1: { name: 'logic.do', slots: { name: 'Verse', inputs: [] }, next: 'd2' },
  d2: { name: 'logic.do', slots: { name: { block: 't1' }, inputs: [] }, next: 'd3' },
  t1: { name: 'logic.text', slots: { value: ' verse' } },
  d3: { name: 'logic.do', slots: { name: 'chorus', inputs: [] }, next: 'n1' },
  n1: { name: 'music.on-every-note', slots: { action: 'verse' }, next: 'p1' },
  p1: { name: 'logic.print', slots: { value: 'verse' } },
  a1: { name: 'logic.action', slots: { name: 'verse' } },
  a2: { name: 'logic.action', slots: { name: 'chorus' } },
  a3: { name: 'logic.action' },
  d4: { name: 'logic.do' },
};

async function startWithActions() {
  const base = await startTestBase(['logic', 'music']);
  const file = {
    ...{ format: 1, id: 'p_names', title: '', app: '0.16.2', plugins: [], settings: {} },
    ...{ created: '', modified: '', pluginData: {}, assets: [], blocks: BLOCKS },
    stacks: ['s1', 'a1', 'a2', 'a3', 'd4'].map((top) => ({ top, x: 0, y: 0 })),
  };
  openProject(base, JSON.stringify(file));
  const api = base.kernel.apiFor('logic');
  const actions = api.services.get<LogicActionsService>('logic.actions');
  const rename = (name: string, newName: string) => {
    const changes = actions.renameChanges(name, newName) ?? [];
    api.program.apply({ label: '', source: 'tool', changes, focus: [] });
    return changes.flatMap((change) => (change.kind === 'setSlot' ? [change.id] : []));
  };
  return { base, actions, rename };
}

test('renaming an action renames every block that names it, and nothing else', async () => {
  const { base, rename } = await startWithActions();

  expect(rename('verse', ' Couplet ').toSorted()).toEqual(['a1', 'd1', 'n1', 't1']);

  const { blocks } = base.program.read();
  expect(blocks.d1?.slots?.name).toBe('Couplet');
  expect(blocks.p1?.slots?.value).toBe('verse');
  base.program.undo();
  expect(base.program.read().blocks.d1?.slots?.name).toBe('Verse');
});

test('an action with no typed name is renamed with the calls that have none', async () => {
  const { rename } = await startWithActions();

  expect(rename('action', 'intro').toSorted()).toEqual(['a3', 'd4']);
});

test("an empty name and another action's name are refused, a new spelling is not", async () => {
  const { actions } = await startWithActions();

  expect(actions.renameChanges('verse', '  ')).toBeUndefined();
  expect(actions.renameChanges('verse', 'CHORUS')).toBeUndefined();
  expect(actions.renameChanges('verse', 'VERSE')).toHaveLength(4);
});

test('a free name is one no action and no call uses', async () => {
  const { actions } = await startWithActions();

  expect(actions.freeName('Verse')).toBe('Verse1');
  expect(actions.freeName('bridge')).toBe('bridge');
});
