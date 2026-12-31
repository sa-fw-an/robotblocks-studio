import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { copyBlocks, createProgram, pasteFragment } from '../src/index';
import { BELL, makePasteSetup, makeProject, makeSetup, makeSmallProgram } from './test-setup';

// A project whose one block is a placeholder from a plugin that isn't on, holding a picture.
function makeStampProject(): Project {
  const project = makeProject(
    { s1: { name: 'paint.stamp', slots: { picture: { asset: 'a1' } } } },
    [{ top: 's1', x: 40, y: 40 }],
  );
  return {
    ...project,
    plugins: [...project.plugins, { name: 'paint', version: 3 }],
    settings: { paint: { width: 2 } },
    assets: [BELL],
  };
}

test('pasting into another project gives every block a new id and keeps the links', () => {
  const { setup } = makeSetup();
  const source = makeSmallProgram().program.read();
  const target = makeSmallProgram().program;

  const fragment = copyBlocks(source, ['b2'], setup);
  const paste = pasteFragment(fragment, target.read(), setup, makePasteSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  target.apply(paste.step);

  const blocks = target.read().blocks;
  expect(Object.keys(blocks).toSorted()).toEqual(['b1', 'b2', 'b3', 'n1', 'n2']);
  expect(blocks.n1).toEqual({ name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'n2' } });
  expect(target.read().stacks.at(-1)).toEqual({ top: 'n1', x: 500, y: 300 });
});

test('a paste keeps the blocks below, the plugged blocks and a list of plugged blocks', () => {
  const { setup } = makeSetup();
  const number = { name: 'logic.number', slots: { value: 1 } };
  const source = makeProject(
    {
      b1: { name: 'logic.repeat', slots: { times: { block: 'b2' } }, next: 'b5' },
      b2: { name: 'logic.sum', slots: { items: [{ block: 'b3' }, { block: 'b4' }] } },
      b3: number,
      b4: number,
      b5: { name: 'logic.print', slots: { words: 'after' } },
    },
    [{ top: 'b1', x: 0, y: 0 }],
  );
  const target = makeProject({ n1: number }, [{ top: 'n1', x: 0, y: 0 }]);
  const program = createProgram(setup, target);

  const paste = pasteFragment(copyBlocks(source, ['b1'], setup), target, setup, makePasteSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  program.apply(paste.step);

  // The project already has a block n1, so the new ids start at n2.
  expect(program.read().blocks).toEqual({
    n1: number,
    n2: { name: 'logic.repeat', slots: { times: { block: 'n3' } }, next: 'n6' },
    n3: { name: 'logic.sum', slots: { items: [{ block: 'n4' }, { block: 'n5' }] } },
    n4: number,
    n5: number,
    n6: { name: 'logic.print', slots: { words: 'after' } },
  });
});

test('a paste is one edit step that undoes as one', () => {
  const { setup } = makeSetup();
  const { program } = makeSmallProgram();
  const before = program.read();

  const paste = pasteFragment(copyBlocks(before, ['b1'], setup), before, setup, makePasteSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  program.apply(paste.step);
  program.undo();

  expect(program.read()).toEqual(before);
});

test('text that is not a fragment pastes nothing', () => {
  const { setup } = makeSetup();
  const target = makeSmallProgram().program.read();

  expect(pasteFragment('hello there', target, setup, makePasteSetup())).toBeUndefined();
});

test('an asset with the same hash as one in the target project is reused', () => {
  const { setup } = makeSetup();
  const fragment = copyBlocks(makeStampProject(), ['s1'], setup);
  const target = { ...makeProject({}, []), assets: [{ ...BELL, id: 'mine' }] };

  const paste = pasteFragment(fragment, target, setup, makePasteSetup());

  expect(paste?.step.changes).toEqual([
    {
      kind: 'addBlock',
      id: 'n1',
      block: { name: 'paint.stamp', slots: { picture: { asset: 'mine' } } },
    },
    { kind: 'addStack', index: 0, stack: { top: 'n1', x: 500, y: 300 } },
  ]);
});

test('a block and an asset with the same id each keep their own new id', () => {
  const { setup } = makeSetup();
  const project = makeProject(
    { a1: { name: 'paint.stamp', slots: { picture: { asset: 'a1' } } } },
    [{ top: 'a1', x: 40, y: 40 }],
  );
  const source = {
    ...project,
    plugins: [...project.plugins, { name: 'paint', version: 3 }],
    assets: [BELL],
  };
  const target = { ...makeProject({}, []), assets: [{ ...BELL, id: 'mine' }] };

  const paste = pasteFragment(copyBlocks(source, ['a1'], setup), target, setup, makePasteSetup());

  expect(paste?.step.changes[0]).toEqual({
    kind: 'addBlock',
    id: 'n1',
    block: { name: 'paint.stamp', slots: { picture: { asset: 'mine' } } },
  });
});

test('an asset whose bytes are stored in this browser is added to the target project', () => {
  const { setup } = makeSetup();
  const fragment = copyBlocks(makeStampProject(), ['s1'], setup);

  const paste = pasteFragment(fragment, makeProject({}, []), setup, makePasteSetup([BELL.hash]));

  expect(paste?.step.changes[0]).toEqual({
    kind: 'addAsset',
    asset: { ...BELL, id: 'n1', file: 'assets/n1.wav' },
  });
  expect(paste?.problems).not.toContainEqual({ kind: 'missingAsset', name: 'bell.wav' });
});

test('an asset this browser does not have is left out and the report says so', () => {
  const { setup } = makeSetup();
  const fragment = copyBlocks(makeStampProject(), ['s1'], setup);

  const paste = pasteFragment(fragment, makeProject({}, []), setup, makePasteSetup());

  expect(paste?.step.changes.map((change) => change.kind)).toEqual(['addBlock', 'addStack']);
  expect(paste?.problems).toContainEqual({ kind: 'missingAsset', name: 'bell.wav' });
});

test('blocks from a plugin that is not on paste as placeholders, without its settings', () => {
  const { setup } = makeSetup();
  const fragment = copyBlocks(makeStampProject(), ['s1'], setup);
  const target = createProgram(setup, makeProject({}, []));

  const paste = pasteFragment(fragment, target.read(), setup, makePasteSetup([BELL.hash]));
  if (paste === undefined) throw new Error('Expected a fragment');
  target.apply(paste.step);

  expect(paste.problems).toContainEqual({ kind: 'missingPlugin', block: 's1', plugin: 'paint' });
  expect(target.read().blocks.n2?.name).toBe('paint.stamp');
  expect(target.read().settings).toEqual({});
  expect(JSON.parse(fragment)).toMatchObject({ plugins: [{ name: 'paint', version: 3 }] });
});
