import { vi } from 'vitest';
import type { EditStep, PluginApi } from '@rbs/plugin-api';
import type { ShownPerson, WorkspacePlace } from '@rbs/plugin-api';
import { makePeopleStore } from '@rbs/app';
import { joinRoom, makeRoom } from '../../../plugins/rooms/room-actions';
import type { Entry } from '../../../plugins/rooms/room-actions';
import { findRoomState } from '../../../plugins/rooms/room-state';
import { FakeRooms } from './fake-rooms';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';
import type { TestBase } from './test-base';

/** The code of the fake server's one room. */
export const ROOM = 'room-code-1234567';

/** A fake server whose streams the page opens, on a clock the test moves. Undo it with `endFakeRooms`. */
export function startFakeRooms(): FakeRooms {
  const rooms = new FakeRooms();
  vi.stubGlobal('EventSource', rooms.streamClass());
  vi.useFakeTimers();
  return rooms;
}

export function endFakeRooms(): void {
  vi.useRealTimers();
  vi.unstubAllGlobals();
}

/** Longer than the first try to connect again. */
export const RETRY_MS = 600;

// Calls and streams answer in promises, so a test lets those finish.
export async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(1);
}

/** One person's app, with what its workspace was asked to draw. */
export type RoomPerson = {
  base: TestBase;
  api: PluginApi;
  drawn: () => readonly ShownPerson[];
  move: (place: WorkspacePlace | null) => void;
};

export async function startPerson(rooms: FakeRooms): Promise<RoomPerson> {
  const serverCheck = makeTestPlugin('server-check', [], {
    start: (api) => {
      api.services.provide('server-check', rooms.service);
    },
  });
  const people = makePeopleStore();
  const base = await startTestBase(['logic', 'rooms'], [serverCheck], { people });
  base.setStorage({
    saveFile: () => Promise.reject(new Error('Not used here')),
    readFile: () => Promise.reject(new Error('Not used here')),
    replaceOpen: () => Promise.reject(new Error('Not used here')),
    openAsNew: (text) => {
      const project = JSON.parse(text) as object;
      base.program.open(JSON.stringify({ ...project, id: 'p_joined' }));
      return Promise.resolve();
    },
  });
  const api = base.kernel.apiFor('rooms');
  return { base, api, drawn: people.read, move: people.reportPlace };
}

export function shownTo({ api }: RoomPerson) {
  return findRoomState(api).shown;
}

/** Ana with a room for a small project. */
export async function startAna(rooms: FakeRooms, entry?: Entry): Promise<RoomPerson> {
  const ana = await startPerson(rooms);
  openProject(ana.base, readTestFile('projects/logic-tour.json'));
  await makeRoom(findRoomState(ana.api), 'Ana', entry);
  await settle();
  return ana;
}

/** Ana with a room, and Ben, who joined it. */
export async function startTwo(rooms: FakeRooms): Promise<[RoomPerson, RoomPerson]> {
  const [ana, ben] = [await startAna(rooms), await startPerson(rooms)];
  await joinRoom(findRoomState(ben.api), ROOM, 'Ben');
  await settle();
  return [ana, ben];
}

/** Gives the tab a session storage, which a reload keeps. */
export function keepSessionStorage(): void {
  const kept = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
}

export function blocksOf({ base }: RoomPerson) {
  const { blocks, stacks } = base.program.read();
  return { blocks, stacks };
}

export function addPrint(person: RoomPerson, id: string): void {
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
