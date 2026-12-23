import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { EditStep, PluginApi } from '@rbs/plugin-api';
import { joinRoom, leaveRoom, makeRoom } from '../../../plugins/rooms/room-actions';
import { findRoomState } from '../../../plugins/rooms/room-state';
import { FakeRooms } from './fake-rooms';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const ROOM = 'room-code-1234567';
// Longer than the first try to connect again.
const RETRY_MS = 600;

let rooms: FakeRooms;

beforeEach(() => {
  rooms = new FakeRooms();
  vi.stubGlobal('EventSource', rooms.streamClass());
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Calls and streams answer in promises, so a test lets those finish.
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(1);
}

type Person = { base: TestBase; api: PluginApi };

async function startPerson(): Promise<Person> {
  const serverCheck = makeTestPlugin('server-check', [], {
    start: (api) => {
      api.services.provide('server-check', rooms.service);
    },
  });
  const base = await startTestBase(['logic', 'rooms'], [serverCheck]);
  base.setStorage({
    saveFile: () => Promise.reject(new Error('Not used here')),
    readFile: () => Promise.reject(new Error('Not used here')),
    openAsNew: (text) => {
      const project = JSON.parse(text) as object;
      base.program.open(JSON.stringify({ ...project, id: 'p_joined' }));
      return Promise.resolve();
    },
  });
  return { base, api: base.kernel.apiFor('rooms') };
}

function shownTo({ api }: Person) {
  return findRoomState(api).shown;
}

async function startTwo(): Promise<[Person, Person]> {
  const [ana, ben] = [await startPerson(), await startPerson()];
  openProject(ana.base, readTestFile('projects/logic-tour.json'));
  await makeRoom(findRoomState(ana.api), 'Ana');
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');
  await settle();
  return [ana, ben];
}

function blocksOf({ base }: Person) {
  const { blocks, stacks } = base.program.read();
  return { blocks, stacks };
}

function addPrint(person: Person, id: string): void {
  const step: EditStep = {
    label: 'Edit',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'logic.print', slots: { value: id } } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
  person.api.program.apply(step);
}

test('a person who joins gets the project as a new one of their own', async () => {
  const [ana, ben] = await startTwo();

  expect(blocksOf(ben)).toEqual(blocksOf(ana));
  expect(ben.base.program.read().id).toBe('p_joined');
});

test('both see who is in the room', async () => {
  const [ana, ben] = await startTwo();

  for (const person of [ana, ben]) {
    expect(shownTo(person)).toMatchObject({
      kind: 'in',
      isLive: true,
      members: [{ name: 'Ana' }, { name: 'Ben' }],
    });
  }
});

test('edits made by both at the same moment end up in both projects', async () => {
  const [ana, ben] = await startTwo();
  addPrint(ana, 'fromAna');
  addPrint(ben, 'fromBen');
  await settle();

  expect(blocksOf(ana)).toEqual(blocksOf(ben));
  expect(Object.keys(blocksOf(ana).blocks)).toEqual(expect.arrayContaining(['fromAna', 'fromBen']));
});

test('the room says which block the other person changed last', async () => {
  const [ana, ben] = await startTwo();
  addPrint(ben, 'fromBen');
  await settle();

  expect(shownTo(ana)).toMatchObject({ blocks: { member2: 'fromBen' } });
});

test('edits made while the connection is lost go out when it is back', async () => {
  const [ana, ben] = await startTwo();
  rooms.loseStreams();
  addPrint(ana, 'fromAna');
  await settle();
  expect(shownTo(ana)).toMatchObject({ isLive: false });
  expect(blocksOf(ben).blocks.fromAna).toBeUndefined();

  await vi.advanceTimersByTimeAsync(RETRY_MS);

  expect(shownTo(ana)).toMatchObject({ isLive: true });
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
  expect(blocksOf(ben).blocks.fromAna).toBeDefined();
});

test('an edit the server finds too big goes away again, with a notice', async () => {
  const [ana, ben] = await startTwo();
  rooms.refused = { path: 'steps', error: 'too-big' };
  addPrint(ana, 'fromAna');
  await settle();

  expect(blocksOf(ana)).toEqual(blocksOf(ben));
  expect(ana.base.notified).toContain('rooms.tooBig');
});

test('an app out of step with the others starts again from the room', async () => {
  const [ana, ben] = await startTwo();
  addPrint(ana, 'fromAna');
  await settle();
  // A step that fits nobody's project: taking it in fails, and joining again puts things right.
  const line = findRoomState(ben.api).line;
  line?.arrived.push({ seq: 2, from: 'member1', id: 'x', step: { changes: 'broken' } });
  addPrint(ana, 'second');
  await settle();
  await vi.advanceTimersByTimeAsync(RETRY_MS);

  expect(rooms.calls.filter((call) => call === 'join')).toHaveLength(2);
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
});

test('leaving keeps the project here, and later edits stay here', async () => {
  const [ana, ben] = await startTwo();
  leaveRoom(findRoomState(ben.api));
  addPrint(ben, 'alone');
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out' });
  expect(blocksOf(ben).blocks.alone).toBeDefined();
  expect(blocksOf(ana).blocks.alone).toBeUndefined();
  expect(shownTo(ana)).toMatchObject({ members: [{ name: 'Ana' }] });
});

test('opening another project leaves the room and changes nothing in it', async () => {
  const [ana, ben] = await startTwo();
  const before = blocksOf(ana);
  openProject(ben.base, readTestFile('projects/logic-tour.json'));
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out' });
  expect(blocksOf(ana)).toEqual(before);
});

test('a link to a room that is over says so, and opens nothing', async () => {
  const ben = await startPerson();
  const before = ben.base.program.read().id;
  rooms.refused = { path: 'join', error: 'no-room' };
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.noRoom' });
  expect(ben.base.program.read().id).toBe(before);
});

test('after a reload the tab goes back to its room', async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
  const ana = await startPerson();
  const text = readTestFile('projects/logic-tour.json');
  openProject(ana.base, text);
  await makeRoom(findRoomState(ana.api), 'Ana');
  addPrint(ana, 'fromAna');
  await settle();

  const reloaded = await startPerson();
  openProject(reloaded.base, text);
  await settle();

  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: true });
  expect(blocksOf(reloaded).blocks.fromAna).toBeDefined();
});
