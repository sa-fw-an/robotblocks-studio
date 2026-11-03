import { expect, test } from 'vitest';
import type { Incoming, IncomingChanges } from '@rbs/plugin-api';
import { copyBlocks, createProgram, pasteFragment } from '../src/index';
import type { PasteSetup } from '../src/index';
import { makeProject, makeSetup, makeSmallProgram } from './test-setup';

function pasteSetup(): PasteSetup {
  let count = 0;
  return {
    label: 'Paste',
    at: { x: 0, y: 0 },
    makeId: () => {
      count += 1;
      return `n${count}`;
    },
    storedAssetHashes: new Set(),
  };
}

// A logic plugin whose hook writes down what it heard and gives back the changes it is handed.
function setupWithHook(changes: IncomingChanges) {
  const heard: Incoming[] = [];
  const adjustIncoming = (incoming: Incoming) => {
    heard.push(incoming);
    return changes;
  };
  const { setup } = makeSetup([{ name: 'logic', version: 1, upgrades: [], adjustIncoming }]);
  return { setup, heard };
}

test("a plugin's new slot values reach the pasted blocks before they come in", () => {
  const { setup, heard } = setupWithHook({ slots: [{ block: 'b3', slot: 'words', value: 'bye' }] });
  const source = makeSmallProgram().program.read();
  const target = createProgram(setup, makeProject({}, []));

  const paste = pasteFragment(
    copyBlocks(source, ['b3'], setup),
    target.read(),
    setup,
    pasteSetup(),
  );
  if (paste === undefined) throw new Error('Expected a fragment');
  target.apply(paste.step);

  expect(heard.map((incoming) => incoming.way)).toEqual(['paste']);
  expect(target.read().blocks.n1?.slots).toEqual({ words: 'bye' });
});

test("a merge hands the plugin the other project, and its plugin data joins the merge's one undo step", () => {
  const { setup, heard } = setupWithHook({ pluginData: { joined: true } });
  const program = createProgram(setup, makeProject({}, []));
  const before = program.read();
  const other = { ...makeProject({}, []), pluginData: { logic: { theirs: 1 } } };

  program.merge(JSON.stringify(other), pasteSetup());
  const merged = program.read().pluginData;
  program.undo();

  expect(heard[0]?.way).toBe('merge');
  expect(heard[0]?.incoming.pluginData).toEqual({ logic: { theirs: 1 } });
  expect(merged).toEqual({ logic: { joined: true } });
  expect(program.read()).toEqual(before);
});

test('a plugin can only change blocks that are coming in', () => {
  const { setup } = setupWithHook({ slots: [{ block: 'mine', slot: 'words', value: 'x' }] });
  const source = makeSmallProgram().program.read();

  expect(() =>
    pasteFragment(copyBlocks(source, ['b3'], setup), source, setup, pasteSetup()),
  ).toThrow('Block mine is not coming in');
});

const BELL = {
  id: 'a1',
  name: 'bell.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'bell',
  file: 'assets/a1.wav',
};

test("the plugin hears each incoming file's id in the project: a new one, or the same file's id", () => {
  const { setup, heard } = setupWithHook({});
  const horn = { ...BELL, id: 'a2', name: 'horn.wav', hash: 'horn', file: 'assets/a2.wav' };
  const project = { ...makeProject({}, []), assets: [{ ...BELL, id: 'mine' }] };
  const program = createProgram(setup, project);
  const picture = { name: 'paint.stamp', slots: { picture: { asset: 'a2' } } };
  const other = {
    ...makeProject({ p1: picture }, [{ top: 'p1', x: 0, y: 0 }]),
    assets: [BELL, horn],
  };
  const merge = { ...pasteSetup(), storedAssetHashes: new Set(['bell', 'horn']) };

  program.merge(JSON.stringify(other), merge);

  expect([...(heard[0]?.assetIds ?? [])]).toEqual([
    ['a1', 'mine'],
    ['a2', 'n1'],
  ]);
  expect(program.read().blocks.n2?.slots).toEqual({ picture: { asset: 'n1' } });
});
