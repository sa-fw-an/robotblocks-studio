import type { BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readCodeMap } from '../code-map';
import { filterCodeMap } from '../code-map-filter';
import { layOutCodeMap } from '../code-map-layout';
import { findLoops, isLoopCall } from '../code-map-loops';
import { makeProject } from './make-project';
import { ACTION_NAME, TEST_BLOCKS } from './test-blocks';

const PROJECT = makeProject(
  {
    s1: { name: 'logic.start', inside: { do: 'c1' } },
    c1: { name: 'logic.do', slots: { name: 'jump' }, next: 'c2' },
    c2: { name: 'logic.do', slots: { name: 'fly' } },
    a1: { name: 'logic.action', slots: { name: 'jump' }, inside: { do: 'c3' } },
    c3: { name: 'logic.do', slots: { name: 'jump' } },
  },
  ['s1', 'a1'],
);

test('the map has a node per stack and a call for each do block, found by its action name', () => {
  const map = readCodeMap(PROJECT, TEST_BLOCKS);

  expect(map.nodes).toEqual([
    { top: 's1', name: '', isAction: false },
    { top: 'a1', name: 'jump', isAction: true },
  ]);
  expect(map.calls).toEqual([
    { from: 's1', name: 'jump', to: 'a1' },
    { from: 's1', name: 'fly', to: undefined },
    { from: 'a1', name: 'jump', to: 'a1' },
  ]);
});

test('a call finds its action whatever the capitals and extra spaces in its name', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'c1' } },
      c1: { name: 'logic.do', slots: { name: ' Jump' } },
      a1: { name: 'logic.action', slots: { name: 'jump' } },
    },
    ['s1', 'a1'],
  );

  expect(readCodeMap(project, TEST_BLOCKS).calls).toEqual([
    { from: 's1', name: ' Jump', to: 'a1' },
  ]);
});

test('a calc block plugged into a slot, or into a block that is, counts as a call', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'f1' } },
      f1: { name: 'turtle.forward', slots: { steps: { block: 'p1' } } },
      p1: { name: 'logic.plus', slots: { left: 1, right: { block: 'k1' } } },
      k1: { name: 'logic.calc', slots: { name: 'size', inputs: [{ block: 'k2' }] } },
      k2: { name: 'logic.calc', slots: { name: 'width' } },
      a1: { name: 'logic.action', slots: { name: 'size' } },
    },
    ['s1', 'a1'],
  );

  expect(readCodeMap(project, TEST_BLOCKS).calls).toEqual([
    { from: 's1', name: 'size', to: 'a1' },
    { from: 's1', name: 'width', to: undefined },
  ]);
});

test('a call whose name is plugged in from another block is a dynamic call', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'c1' } },
      c1: { name: 'logic.do', slots: { name: { block: 'v1' } } },
      v1: { name: 'logic.box' },
    },
    ['s1'],
  );

  expect(readCodeMap(project, TEST_BLOCKS).dynamicCallers).toEqual(['s1']);
});

test('any block with a slot for an action name calls it, like on every beat', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'h1' } },
      h1: { name: 'music.on-every-beat', slots: { action: 'tick' } },
      a1: { name: 'logic.action', slots: { name: 'tick' } },
    },
    ['s1', 'a1'],
  );

  const onEveryBeat: BlockDefinition = {
    name: 'on-every-beat',
    palette: 'test',
    shape: 'command',
    slots: { action: ACTION_NAME },
  };
  const blocks = [...TEST_BLOCKS, { name: 'music.on-every-beat', definition: onEveryBeat }];

  expect(readCodeMap(project, blocks).calls).toEqual([{ from: 's1', name: 'tick', to: 'a1' }]);
});

test('a name nobody typed is the one the slot starts with', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'c1' } },
      c1: { name: 'logic.do' },
      a1: { name: 'logic.action' },
    },
    ['s1', 'a1'],
  );

  const map = readCodeMap(project, TEST_BLOCKS);

  expect(map.nodes[1]?.name).toBe('action');
  expect(map.calls).toEqual([{ from: 's1', name: 'action', to: 'a1' }]);
  expect(map.dynamicCallers).toEqual([]);
});

test('callers sit above the actions they call, and a missing action goes in a layer of its own', () => {
  const boxes = layOutCodeMap(readCodeMap(PROJECT, TEST_BLOCKS));

  expect(boxes.map((box) => `${box.key}@${String(box.spot.layer)}`)).toEqual([
    's1@0',
    'a1@1',
    'missing:fly@2',
  ]);
});

// Start calls ping, ping and pong call each other, pong calls beep, and beep calls nothing.
const PING_PONG = makeProject(
  {
    s1: { name: 'logic.start', inside: { do: 'c1' } },
    c1: { name: 'logic.do', slots: { name: 'ping' } },
    a1: { name: 'logic.action', slots: { name: 'ping' }, inside: { do: 'c2' } },
    c2: { name: 'logic.do', slots: { name: 'pong' } },
    a2: { name: 'logic.action', slots: { name: 'pong' }, inside: { do: 'c3' } },
    c3: { name: 'logic.do', slots: { name: 'ping' }, next: 'c4' },
    c4: { name: 'logic.do', slots: { name: 'beep' } },
    a3: { name: 'logic.action', slots: { name: 'beep' } },
  },
  ['s1', 'a1', 'a2', 'a3'],
);

test('an action that calls itself is a loop of its own', () => {
  const map = readCodeMap(PROJECT, TEST_BLOCKS);

  expect([...findLoops(map)]).toEqual([['a1', []]]);
});

test('two actions that call each other are in one loop, and only the calls between them are part of it', () => {
  const map = readCodeMap(PING_PONG, TEST_BLOCKS);
  const loops = findLoops(map);

  expect(loops.get('a1')?.map(({ name }) => name)).toEqual(['pong']);
  expect(loops.get('a2')?.map(({ name }) => name)).toEqual(['ping']);
  expect(map.calls.map((call) => `${call.name}: ${String(isLoopCall(loops, call))}`)).toEqual([
    'ping: false',
    'pong: true',
    'ping: true',
    'beep: false',
  ]);
});

test('a filter keeps the stacks whose name holds the words, and those they call or are called by', () => {
  const shown = filterCodeMap(readCodeMap(PING_PONG, TEST_BLOCKS), ' BEE ', (node) => node.name);

  expect(shown.nodes.map(({ name }) => name)).toEqual(['pong', 'beep']);
  expect(shown.calls.map(({ name }) => name)).toEqual(['beep']);
});

test('a filter finds an action nobody made by the name it is called by', () => {
  const shown = filterCodeMap(readCodeMap(PROJECT, TEST_BLOCKS), 'fly', (node) => node.name);

  expect(shown.nodes.map(({ top }) => top)).toEqual(['s1']);
  expect(shown.calls.map(({ name }) => name)).toEqual(['fly']);
});
