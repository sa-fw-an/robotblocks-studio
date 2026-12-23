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
  // Ben made this one, and is told of a step whose number is too high, so one is missing.
  addPrint(ben, 'fromBen');
  await settle();
  findRoomState(ben.api).line?.arrived.push({ seq: 9, from: 'member1', id: 'x', step: {} });
  addPrint(ana, 'second');
  await settle();
  await vi.advanceTimersByTimeAsync(RETRY_MS);

  expect(rooms.calls.filter((call) => call === 'join')).toHaveLength(2);
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
});

test("a step that fits nobody's project ends the room for nobody", async () => {
  const [ana, ben] = await startTwo();
  rooms.addStep({ nope: 1 });
  addPrint(ana, 'fromAna');
  await settle();

  expect(shownTo(ben)).toMatchObject({ kind: 'in', isLive: true });
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
  expect(blocksOf(ben).blocks.fromAna).toBeDefined();
});

test('one huge edit does not take the next one with it', async () => {
  const [ana, ben] = await startTwo();
  const call = rooms.service.call.bind(rooms.service);
  rooms.service.call = (path, request) =>
    JSON.stringify(request.body).includes('huge')
      ? Promise.resolve({ isOk: false, error: 'too-big' })
      : call(path, request);
  addPrint(ana, 'huge');
  addPrint(ana, 'small');
  await settle();

  expect(blocksOf(ana).blocks.huge).toBeUndefined();
  expect(blocksOf(ben).blocks.small).toBeDefined();
  expect(blocksOf(ana)).toEqual(blocksOf(ben));
});

test('sending that keeps failing is tried less and less often', async () => {
  const [ana] = await startTwo();
  rooms.refused = { path: 'steps', error: 'too-many' };
  addPrint(ana, 'fromAna');
  await vi.advanceTimersByTimeAsync(60_000);

  expect(rooms.calls.filter((call) => call === 'steps').length).toBeLessThan(20);
});

test('edits made while a room is being made reach the people who join', async () => {
  const [ana, ben] = [await startPerson(), await startPerson()];
  openProject(ana.base, readTestFile('projects/logic-tour.json'));
  const making = makeRoom(findRoomState(ana.api), 'Ana');
  addPrint(ana, 'early');
  await making;
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');
  await settle();

  expect(blocksOf(ana).blocks.early).toBeDefined();
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
});

test('an edit made while a joined project is still being stored reaches the others', async () => {
  const [ana, ben] = [await startPerson(), await startPerson()];
  openProject(ana.base, readTestFile('projects/logic-tour.json'));
  await makeRoom(findRoomState(ana.api), 'Ana');
  ben.base.kernel.apiFor('logic').messages.on('program.opened', () => {
    queueMicrotask(() => {
      addPrint(ben, 'early');
    });
  });
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');
  await settle();

  expect(blocksOf(ana).blocks.early).toBeDefined();
  expect(blocksOf(ben)).toEqual(blocksOf(ana));
});

test('a room whose project is damaged says so, and opens nothing', async () => {
  const ben = await startPerson();
  rooms.project = 'not a project';
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.cantOpen' });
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

test('a project opened in the same place as the old one leaves the room too', async () => {
  const [ana, ben] = await startTwo();
  const { id } = ben.base.program.read();
  const other = JSON.parse(readTestFile('projects/logic-tour.json')) as object;
  openProject(ben.base, JSON.stringify({ ...other, id, blocks: {}, stacks: [] }));
  addPrint(ana, 'fromAna');
  await settle();

  expect(shownTo(ben)).toEqual({ kind: 'out' });
  expect(blocksOf(ben).blocks).toEqual({});
});

test('a link to a room that is over says so, and opens nothing', async () => {
  const ben = await startPerson();
  const before = ben.base.program.read().id;
  rooms.refused = { path: 'join', error: 'no-room' };
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');

  expect(shownTo(ben)).toEqual({ kind: 'out', problem: 'problems.noRoom' });
  expect(ben.base.program.read().id).toBe(before);
});

function keepSessionStorage(): void {
  const kept = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
}

test("a copy of a tab leaves the first one's place in the room alone", async () => {
  keepSessionStorage();
  rooms.room = 'room-of-a-copied-tab';
  // Another tab holds every place.
  const request = (_name: string, _options: object, act: (lock: null) => void) => {
    act(null);
    return Promise.resolve();
  };
  vi.stubGlobal('navigator', { locks: { request } });
  const ana = await startPerson();
  const text = readTestFile('projects/logic-tour.json');
  openProject(ana.base, text);
  await makeRoom(findRoomState(ana.api), 'Ana');
  const copy = await startPerson();
  openProject(copy.base, text);
  await settle();

  expect(rooms.calls).not.toContain('leave');
  expect(shownTo(copy)).toEqual({ kind: 'out' });
});

test('after a reload the tab goes back to its room', async () => {
  keepSessionStorage();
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

test('a server found before there is a project to read asks for no room, and breaks nothing', async () => {
  keepSessionStorage();
  const ana = await startPerson();
  const text = readTestFile('projects/logic-tour.json');
  openProject(ana.base, text);
  await makeRoom(findRoomState(ana.api), 'Ana');
  const broken: unknown[] = [];
  const hear = (reason: unknown) => broken.push(reason);
  process.on('unhandledRejection', hear);
  rooms.isFoundAtOnce = true;
  const reloaded = await startPerson();
  await settle();
  expect(shownTo(reloaded)).toEqual({ kind: 'out' });

  openProject(reloaded.base, text);
  await settle();
  process.off('unhandledRejection', hear);

  expect(broken).toEqual([]);
  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: true });
});
