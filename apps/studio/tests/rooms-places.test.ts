import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { setHidingPeople } from '../../../plugins/rooms/draw-people';
import { leaveRoom } from '../../../plugins/rooms/room-actions';
import { findRoomState } from '../../../plugins/rooms/room-state';
import type { FakeRooms } from './fake-rooms';
import { endFakeRooms, settle, shownTo, startAna, startFakeRooms, startTwo } from './rooms-base';

const SEND_EVERY_MS = 120;
const PLACE = { x: 1, y: 2, blocks: ['b1'] };

let rooms: FakeRooms;

beforeEach(() => {
  rooms = startFakeRooms();
});

afterEach(endFakeRooms);

test('a place goes out at once, and the moves of the next moment go out as one', async () => {
  const [ana] = await startTwo(rooms);
  for (const x of [1, 2, 3, 4]) ana.move({ x, y: 0, blocks: [] });
  await settle();
  expect(rooms.places).toEqual([{ from: 'member1', place: { x: 1, y: 0, blocks: [] } }]);

  await vi.advanceTimersByTimeAsync(SEND_EVERY_MS);

  expect(rooms.places.slice(1)).toEqual([{ from: 'member1', place: { x: 4, y: 0, blocks: [] } }]);
});

test('a place that did not change, or did not get through, is not sent again', async () => {
  const [ana] = await startTwo(rooms);
  rooms.refused = { path: 'place', error: 'too-many' };
  ana.move(PLACE);
  ana.move(PLACE);
  await vi.advanceTimersByTimeAsync(10 * SEND_EVERY_MS);

  expect(rooms.calls.filter((call) => call === 'place')).toHaveLength(1);
});

test('nothing is sent while nobody else is in the room', async () => {
  const ana = await startAna(rooms);
  ana.move(PLACE);
  await settle();

  expect(rooms.calls).not.toContain('place');
});

test('at most 20 selected blocks are sent', async () => {
  const [ana] = await startTwo(rooms);
  ana.move({ x: 0, y: 0, blocks: Array<string>(30).fill('b1') });
  await settle();

  expect(rooms.places[0]?.place).toMatchObject({ blocks: { length: 20 } });
});

test("another person's place is drawn with their name and colour, and their selected block can be shown", async () => {
  const [ana] = await startTwo(rooms);
  rooms.tellPlaces('member1', { member2: PLACE });

  expect(ana.drawn()).toEqual([{ id: 'member2', name: 'Ben', color: 5, place: PLACE }]);
  expect(shownTo(ana)).toMatchObject({ blocks: { member2: 'b1' } });
});

test('hiding the others draws nobody, and showing them again draws them where they are', async () => {
  const [ana] = await startTwo(rooms);
  setHidingPeople(findRoomState(ana.api), true);
  rooms.tellPlaces('member1', { member2: PLACE });
  expect(ana.drawn()).toEqual([]);

  setHidingPeople(findRoomState(ana.api), false);

  expect(ana.drawn()).toMatchObject([{ place: PLACE }]);
});

test('leaving the room draws nobody, and sends no more places', async () => {
  const [ana] = await startTwo(rooms);
  rooms.tellPlaces('member1', { member2: PLACE });
  leaveRoom(findRoomState(ana.api));
  ana.move(PLACE);
  await settle();

  expect(ana.drawn()).toEqual([]);
  expect(rooms.places).toEqual([]);
});

test("a person has the colour the server gave them, in their own list and in everyone else's", async () => {
  const both = await startTwo(rooms);

  for (const person of both) {
    expect(shownTo(person)).toMatchObject({ members: [{ color: 6 }, { color: 5 }] });
  }
});
