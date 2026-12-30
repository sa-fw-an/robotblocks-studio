import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { closeStream } from '../../../plugins/rooms/room-line';
import { findRoomState } from '../../../plugins/rooms/room-state';
import type { FakeRooms } from './fake-rooms';
import {
  RETRY_MS,
  addPrint,
  blocksOf,
  endFakeRooms,
  keepSessionStorage,
  settle,
  shownTo,
  startAna,
  startFakeRooms,
  startPerson,
} from './rooms-base';
import type { RoomPerson } from './rooms-base';
import { openProject } from './test-base';

const LOST_NOTICE_MS = 5000;

let rooms: FakeRooms;
let serverCheck: MockInstance<FakeRooms['service']['checkFeature']>;

beforeEach(() => {
  rooms = startFakeRooms();
  keepSessionStorage();
});

afterEach(endFakeRooms);

function goOffline(): void {
  serverCheck = vi
    .spyOn(rooms.service, 'checkFeature')
    .mockResolvedValue({ isOn: false, reason: 'noAnswer' });
  rooms.refused = { path: 'steps', error: 'no-answer' };
  rooms.loseStreams();
}

function goOnline(): void {
  serverCheck.mockRestore();
  rooms.refused = undefined;
}

// The page goes away without a word, and the tab opens the project as it was stored.
async function reload(person: RoomPerson): Promise<RoomPerson> {
  const { line } = findRoomState(person.api);
  if (line !== undefined) {
    closeStream(line);
    line.isClosed = true;
  }
  const reloaded = await startPerson(rooms);
  openProject(reloaded.base, person.base.program.save());
  await settle();
  return reloaded;
}

function blockIdsInRoom(): string[] {
  return rooms.steps.map(({ step }) => (step as { focus?: string[] }).focus?.[0] ?? '');
}

test('edits made offline go out after a reload, also when the server is still gone then', async () => {
  const ana = await startAna(rooms);
  goOffline();
  addPrint(ana, 'before');
  const reloaded = await reload(ana);
  addPrint(reloaded, 'after');
  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: false });

  goOnline();
  await vi.advanceTimersByTimeAsync(2 * RETRY_MS);

  expect(shownTo(reloaded)).toMatchObject({ kind: 'in', isLive: true });
  expect(blockIdsInRoom()).toEqual(['before', 'after']);
  expect(blocksOf(reloaded).blocks).toMatchObject({ before: {}, after: {} });
});

test('edits made offline go on top when the room has a newer snapshot', async () => {
  const ana = await startAna(rooms);
  const reader = await startPerson(rooms);
  openProject(reader.base, rooms.project);
  addPrint(reader, 'fromBen');
  goOffline();
  addPrint(ana, 'fromAna');
  rooms.project = reader.base.program.save();
  rooms.projectSeq = 1;
  rooms.addStep({});

  goOnline();
  const reloaded = await reload(ana);

  expect(blocksOf(reloaded).blocks).toMatchObject({ fromAna: {}, fromBen: {} });
  expect(blockIdsInRoom().at(-1)).toBe('fromAna');
});

test.each([
  ['no-room', 'problems.ended'],
  ['pass-ended', 'problems.passEnded'],
])(
  'a room that answers %s after a reload leaves the project and its edits here',
  async (error, problem) => {
    const ana = await startAna(rooms);
    goOffline();
    addPrint(ana, 'offline');
    goOnline();
    rooms.refused = { path: 'join', error };

    const reloaded = await reload(ana);

    expect(shownTo(reloaded)).toEqual({ kind: 'out', problem });
    expect(reloaded.base.notified).toContain(`rooms.${problem}`);
    expect(blocksOf(reloaded).blocks.offline).toBeDefined();
  },
);

test('a project edited while the plugin was off stays as it is, out of the room', async () => {
  const ana = await startAna(rooms);
  const without = await ana.base.rebuild({ chosen: ['logic'], presetSettings: {} });
  addPrint(ana, 'alone');
  without.program.setModified('2999-01-01T00:00:00.000Z');

  const again = await without.rebuild({ chosen: ['logic', 'rooms'], presetSettings: {} });
  await settle();

  expect(findRoomState(again.kernel.apiFor('rooms')).shown).toEqual({ kind: 'out' });
  expect(again.program.read().blocks.alone).toBeDefined();
});

test('with no space to keep the room, a reload keeps the project and leaves the room', async () => {
  const ana = await startAna(rooms);
  sessionStorage.setItem = () => {
    throw new Error('full');
  };
  addPrint(ana, 'unkept');

  const reloaded = await reload(ana);

  expect(shownTo(reloaded)).toEqual({ kind: 'out' });
  expect(blocksOf(reloaded).blocks.unkept).toBeDefined();
});

test('a connection that stays lost gives one notice, and one more when it is back', async () => {
  const ana = await startAna(rooms);
  rooms.loseStreams();
  await vi.advanceTimersByTimeAsync(LOST_NOTICE_MS);
  expect(ana.base.notified).toEqual([]);

  goOffline();
  await vi.advanceTimersByTimeAsync(10 * LOST_NOTICE_MS);
  expect(ana.base.notified).toEqual(['rooms.lost']);

  goOnline();
  await vi.advanceTimersByTimeAsync(4 * LOST_NOTICE_MS);
  expect(ana.base.notified).toEqual(['rooms.lost', 'rooms.connectionBack']);
});

test('until the room is open, the tool says that it opens', async () => {
  const ana = await startAna(rooms);
  goOffline();
  addPrint(ana, 'offline');
  rooms.service.checkFeature = () => new Promise(() => undefined);

  expect(shownTo(await reload(ana))).toMatchObject({ kind: 'in', isOpening: true });
});
