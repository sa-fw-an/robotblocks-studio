import { expect, test } from 'vitest';
import { applyStep, makeEmptyProject } from '@rbs/program';
import type { PlainValue, Project } from '@rbs/plugin-api';
import { isBlankProject } from '../src/storage/blank-project';
import { makeWorkStep, readBrowserWork, readWork } from '../src/tools/tool-work';

const FROM_B1 = { tool: 'sea.net', openedFrom: 'b1' };
const FROM_LIST = { tool: 'sea.net', openedFrom: undefined };

// A project holding these blocks, all of a plugin that is off.
function projectWith(...ids: string[]): Project {
  const empty = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '' });
  return {
    ...empty,
    blocks: Object.fromEntries(ids.map((id) => [id, { name: 'sea.net' }])),
    stacks: ids.map((top) => ({ top, x: 0, y: 0 })),
  };
}

function keep(project: Project, place: typeof FROM_B1 | typeof FROM_LIST, work: PlainValue) {
  return applyStep(project, makeWorkStep(project, place, work, 'sea.net'), {
    plugins: [],
    findBlock: () => undefined,
    send: () => undefined,
  });
}

test('work kept in the project reads back only for its own tool block', () => {
  const project = keep(projectWith('b1'), FROM_B1, 'grid');

  expect(readWork(project, FROM_B1)).toBe('grid');
  expect(readWork(project, FROM_LIST)).toBeUndefined();
  expect(readWork(project, { tool: 'sea.crab', openedFrom: 'b1' })).toBeUndefined();
});

test('keeping the work of one tool leaves the work of the others', () => {
  const crab = { tool: 'sea.crab', openedFrom: undefined };
  const project = keep(keep(projectWith(), FROM_LIST, 'grid'), crab, 'claws');

  expect(readWork(project, FROM_LIST)).toBe('grid');
  expect(readWork(project, crab)).toBe('claws');
});

test('a tool block whose id is a name every JavaScript object has starts with no work, and loses its work when gone', () => {
  const place = { tool: 'sea.net', openedFrom: 'constructor' };
  expect(readWork(projectWith('constructor'), place)).toBeUndefined();

  const kept = keep(projectWith('constructor'), place, 'grid');
  const after = keep({ ...kept, blocks: {}, stacks: [] }, FROM_LIST, 'new');

  expect(after.pluginData).toEqual({ app: { toolWork: { 'sea.net': { '': 'new' } } } });
});

test('the work of a tool block that is gone is dropped the next time its tool keeps work', () => {
  const kept = keep(projectWith('b1'), FROM_B1, 'grid');

  const after = keep({ ...kept, blocks: {}, stacks: [] }, FROM_LIST, 'new');

  expect(after.pluginData).toEqual({ app: { toolWork: { 'sea.net': { '': 'new' } } } });
});

test("a project with only a tool's work is not blank, so it is not deleted as an empty one", () => {
  expect(isBlankProject(projectWith())).toBe(true);
  expect(isBlankProject(keep(projectWith(), FROM_LIST, 'grid'))).toBe(false);
});

test('work kept in the older shape reads back for its project and tool block', () => {
  const stored = [
    { project: 'p2', from: 'b1', work: 'work of another project' },
    { project: 'p1', from: 'b1', work: 'old grid' },
  ];

  expect(readBrowserWork(stored, projectWith('b1'), FROM_B1)).toBe('old grid');
  expect(readBrowserWork(stored, projectWith('b1'), FROM_LIST)).toBeUndefined();
  expect(readBrowserWork('broken', projectWith('b1'), FROM_B1)).toBeUndefined();
});
