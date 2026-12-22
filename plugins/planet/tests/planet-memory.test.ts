// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest';
import {
  addMine,
  afterReplace,
  afterRestore,
  EMPTY_MEMORY,
  newMine,
  readMemory,
} from '../planet-memory';
import { repoNameFor } from '../tools/project-tasks';
import { branchNameFor } from '../tools/offer-tasks';
import { ADDRESS, storedMemory, TRACKED } from './show-planet';
import { findPlanet } from '../planet-state';
import { startPlanet } from './start-planet';

afterEach(() => {
  localStorage.clear();
});

test('what was kept is read field by field, and a project from before repos is left out', () => {
  const memory = readMemory({
    mine: [TRACKED, { id: 'old', title: 'Old', ownerKey: 'k' }, 'broken'],
    userId: 'u1',
    liked: ['a', 3],
  });

  expect(memory).toEqual({
    mine: [TRACKED],
    userId: 'u1',
    liked: ['a'],
    reported: [],
    hasSeenTutorial: false,
    replaced: {},
  });
});

test('a save point from before a Replace ends tracking, since it holds the old project', () => {
  const replaced = afterReplace(EMPTY_MEMORY, 'p1');
  const memory = addMine(replaced, TRACKED);

  expect(afterRestore(memory, 'p1', '2020-01-01T00:00:00.000Z').mine[0]?.project).toBeNull();
  expect(afterRestore(memory, 'p1', '2999-01-01T00:00:00.000Z').mine[0]?.project).toBe('p1');
});

test('a save point of a project never replaced keeps it tracked', () => {
  const memory = addMine(EMPTY_MEMORY, TRACKED);

  expect(afterRestore(memory, 'p1', '2020-01-01T00:00:00.000Z')).toBe(memory);
});

test('a project waits offline with no owner key', () => {
  const waiting = readMemory({ mine: [{ ...TRACKED, ownerKey: null }] }).mine[0];

  expect(waiting?.ownerKey).toBeNull();
});

test('a project here tracks only one of mine: a new one takes the link from the old one', () => {
  const before = addMine(
    readMemory(undefined),
    newMine({ repoName: 'a', title: 'A', ownerKey: 'k' }, 'p1'),
  );

  const after = addMine(before, newMine({ repoName: 'b', title: 'B', ownerKey: 'k' }, 'p1'));

  expect(after.mine.map((mine) => [mine.repoName, mine.project])).toEqual([
    ['b', 'p1'],
    ['a', null],
  ]);
});

test('this browser gets one anonymous id for likes, kept for next time', async () => {
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });

  const userId = findPlanet(kernel.apiFor('planet')).readMemory().userId;

  expect(userId).not.toBe('');
  expect(storedMemory()).toMatchObject({ userId });
});

test("a repo's name is made from the title with only the letters GitHub takes", () => {
  expect(repoNameFor('  My  drum song! ')).toBe('My-drum-song');
  expect(repoNameFor('¡¡')).toBe('project');
});

test("a branch's name is made from what was typed", () => {
  expect(branchNameFor(' Faster Drums ')).toBe('faster-drums');
});
