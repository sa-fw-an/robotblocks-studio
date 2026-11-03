import { runHeadless } from '@rbs/engine';
import type { Project, ProjectBlock, Stack } from '@rbs/plugin-api';
import { copyBlocks, makeEmptyProject, pasteFragment } from '@rbs/program';
import type { PasteSetup } from '@rbs/program';
import { expect, test } from 'vitest';
import { openProject, printedLines, startTestBase } from './test-base';

function makeLogicProject(blocks: Record<string, ProjectBlock>, stacks: Stack[]): Project {
  const empty = makeEmptyProject({ id: 'p_logic', title: '', now: '', appVersion: '0.1.0' });
  return { ...empty, plugins: [{ name: 'logic', version: 1 }], blocks, stacks };
}

function placeSetup(): PasteSetup {
  let count = 0;
  return {
    label: 'Paste',
    at: { x: 600, y: 0 },
    makeId: () => {
      count += 1;
      return `n${count}`;
    },
    storedAssetHashes: new Set(),
  };
}

// start → do "action", and the action "action" printing the words.
function actionProject(words: string, prefix: string): Project {
  return makeLogicProject(
    {
      [`${prefix}s`]: { name: 'logic.start', inside: { do: `${prefix}d` } },
      [`${prefix}d`]: { name: 'logic.do', slots: { name: 'action' } },
      [`${prefix}a`]: {
        name: 'logic.action',
        slots: { name: 'action' },
        inside: { do: `${prefix}p` },
      },
      [`${prefix}p`]: { name: 'logic.print', slots: { value: words } },
    },
    [
      { top: `${prefix}s`, x: 0, y: 0 },
      { top: `${prefix}a`, x: 0, y: 200 },
    ],
  );
}

async function startWith(project: Project) {
  const base = await startTestBase(['logic']);
  openProject(base, JSON.stringify(project));
  return base;
}

// Copies these stacks of the project now and pastes them back in, as one step.
function pasteAgain(base: Awaited<ReturnType<typeof startWith>>, tops: string[]) {
  const project = base.program.read();
  const fragment = copyBlocks(project, tops, base.programSetup);
  const paste = pasteFragment(fragment, project, base.programSetup, placeSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  base.program.apply(paste.step);
  return base.program.read().blocks;
}

function slotNamesOf(blocks: Record<string, ProjectBlock>, blockName: string): unknown[] {
  return Object.values(blocks)
    .filter((block) => block.name === blockName)
    .map((block) => block.slots?.name);
}

test('a pasted action whose name is taken gets the first free number, and the pasted calls follow it', async () => {
  const base = await startWith(actionProject('a', 'a'));

  const blocks = pasteAgain(base, ['as', 'aa']);

  expect(blocks.n1?.slots).toEqual({ name: 'action1' });
  expect(slotNamesOf(blocks, 'logic.do').toSorted()).toEqual(['action', 'action1']);
});

test('a pasted action with a free name keeps it', async () => {
  const base = await startWith(makeLogicProject({}, []));
  const fragment = copyBlocks(actionProject('b', 'b'), ['ba'], base.programSetup);

  const paste = pasteFragment(fragment, base.program.read(), base.programSetup, placeSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  base.program.apply(paste.step);

  expect(slotNamesOf(base.program.read().blocks, 'logic.action')).toEqual(['action']);
});

test('a pasted call to an action only the project has keeps calling it', async () => {
  const base = await startWith(actionProject('a', 'a'));

  const blocks = pasteAgain(base, ['as']);

  expect(slotNamesOf(blocks, 'logic.do')).toEqual(['action', 'action']);
});

test('a pasted "when I receive" keeps listening to the same event', async () => {
  const project = makeLogicProject(
    { w1: { name: 'logic.when-i-receive', slots: { name: 'go' } } },
    [{ top: 'w1', x: 0, y: 0 }],
  );
  const base = await startWith(project);

  const blocks = pasteAgain(base, ['w1']);

  expect(slotNamesOf(blocks, 'logic.when-i-receive')).toEqual(['go', 'go']);
});

test('merged projects with the same action name both run, each its own action', async () => {
  const base = await startWith(actionProject('first', 'a'));

  base.program.merge(JSON.stringify(actionProject('second', 'b')), placeSetup());
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages).toSorted()).toEqual(['first', 'second']);
});

test("a merged project's events the project already uses are renamed, so the two programs stay apart", async () => {
  const listener = (prefix: string): Project =>
    makeLogicProject(
      {
        [`${prefix}w`]: { name: 'logic.when-i-receive', slots: { name: 'go' } },
        [`${prefix}b`]: { name: 'logic.broadcast', slots: { name: 'go' } },
      },
      [
        { top: `${prefix}w`, x: 0, y: 0 },
        { top: `${prefix}b`, x: 0, y: 100 },
      ],
    );
  const base = await startWith(listener('a'));

  base.program.merge(JSON.stringify(listener('b')), placeSetup());

  const blocks = base.program.read().blocks;
  expect(slotNamesOf(blocks, 'logic.when-i-receive').toSorted()).toEqual(['go', 'go1']);
  expect(slotNamesOf(blocks, 'logic.broadcast').toSorted()).toEqual(['go', 'go1']);
});

// Sets a variable and prints it; the variable list gives its starting value.
function variableProject(prefix: string, startingValue: number): Project {
  const project = makeLogicProject(
    { [`${prefix}g`]: { name: 'logic.set', slots: { name: 'score', value: 1 } } },
    [{ top: `${prefix}g`, x: 0, y: 0 }],
  );
  const variables = [{ name: 'score', startingValue }];
  return { ...project, pluginData: { logic: { variables } } };
}

test('merged variables combine: the same setting is kept once', async () => {
  const base = await startWith(variableProject('a', 5));

  base.program.merge(JSON.stringify(variableProject('b', 5)), placeSetup());

  expect(base.program.read().pluginData.logic).toEqual({
    variables: [{ name: 'score', startingValue: 5 }],
  });
  expect(slotNamesOf(base.program.read().blocks, 'logic.set')).toEqual(['score', 'score']);
});

test('a merged variable with a different setting is renamed, and its blocks follow', async () => {
  const base = await startWith(variableProject('a', 5));

  base.program.merge(JSON.stringify(variableProject('b', 9)), placeSetup());

  expect(base.program.read().pluginData.logic).toEqual({
    variables: [
      { name: 'score', startingValue: 5 },
      { name: 'score1', startingValue: 9 },
    ],
  });
  expect(slotNamesOf(base.program.read().blocks, 'logic.set').toSorted()).toEqual([
    'score',
    'score1',
  ]);
});

test('one undo takes back the merge, its renames and the combined variables', async () => {
  const base = await startWith(variableProject('a', 5));
  const before = base.program.read();

  base.program.merge(JSON.stringify(variableProject('b', 9)), placeSetup());
  base.program.undo();

  expect(base.program.read()).toEqual(before);
});
