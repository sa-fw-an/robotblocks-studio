import type { IncomingWay, Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import actionBlock from '../blocks/action';
import broadcastBlock from '../blocks/broadcast';
import doBlock from '../blocks/do';
import setBlock from '../blocks/set';
import textBlock from '../blocks/text';
import whenIReceiveBlock from '../blocks/when-i-receive';
import { adjustIncoming } from '../incoming';

const BLOCKS = [actionBlock, broadcastBlock, doBlock, setBlock, textBlock, whenIReceiveBlock];

function projectWith(blocks: Record<string, ProjectBlock>, startingValue?: number): Project {
  const variables = startingValue === undefined ? [] : [{ name: 'verse', startingValue }];
  return { ...EMPTY_PROJECT, blocks, pluginData: { logic: { variables } } };
}

// The new slot values when a project comes into another one.
function slotsAfter(way: IncomingWay, project: Project, incoming: Project) {
  const findBlock = (fullName: string) => BLOCKS.find(({ name }) => `logic.${name}` === fullName);
  return adjustIncoming({ way, project, incoming, assetIds: new Map(), findBlock }).slots;
}

// A block named by a text block saying "verse", plugged into its name slot.
function pluggedName(name: string): Record<string, ProjectBlock> {
  return {
    b1: { name, slots: { name: { block: 't1' } } },
    t1: { name: 'logic.text', slots: { value: 'verse' } },
  };
}

test('a pasted call named by a plugged text block follows its action to the new name', () => {
  const action = { a1: { name: 'logic.action', slots: { name: 'verse' } } };

  const slots = slotsAfter(
    'paste',
    projectWith(action),
    projectWith({ ...action, ...pluggedName('logic.do') }),
  );

  expect(slots).toEqual([
    { block: 'a1', slot: 'name', value: 'verse1' },
    { block: 't1', slot: 'value', value: 'verse1' },
  ]);
});

test('a merged broadcast named by a plugged text block follows its event to the new name', () => {
  const receiver = { w1: { name: 'logic.when-i-receive', slots: { name: 'verse' } } };

  const slots = slotsAfter(
    'merge',
    projectWith(receiver),
    projectWith({ ...receiver, ...pluggedName('logic.broadcast') }),
  );

  expect(slots).toEqual([
    { block: 'w1', slot: 'name', value: 'verse1' },
    { block: 't1', slot: 'value', value: 'verse1' },
  ]);
});

test('a merged set named by a plugged text block follows its variable to the new name', () => {
  const slots = slotsAfter('merge', projectWith({}, 5), projectWith(pluggedName('logic.set'), 9));

  expect(slots).toEqual([{ block: 't1', slot: 'value', value: 'verse1' }]);
});
