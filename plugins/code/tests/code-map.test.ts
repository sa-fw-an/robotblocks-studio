import { expect, test } from 'vitest';
import { readCodeMap } from '../code-map';
import { layOutCodeMap } from '../code-map-layout';
import { makeProject } from './make-project';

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
  const map = readCodeMap(PROJECT);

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

test('a call whose name is plugged in from another block is a dynamic call', () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'c1' } },
      c1: { name: 'logic.do', slots: { name: { block: 'v1' } } },
      v1: { name: 'logic.box' },
    },
    ['s1'],
  );

  expect(readCodeMap(project).dynamicCallers).toEqual(['s1']);
});

test('callers sit above the actions they call, and a missing action goes in a layer of its own', () => {
  const boxes = layOutCodeMap(readCodeMap(PROJECT));

  expect(boxes.map((box) => `${box.key}@${String(box.spot.layer)}`)).toEqual([
    's1@0',
    'a1@1',
    'missing:fly@2',
  ]);
});
