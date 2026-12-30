// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeRoomEvents } from '../room-events';
import type { RoomEvents } from '../room-line';
import { findRoomState, show } from '../room-state';
import type { RoomState } from '../room-state';
import { waitAtDoor } from '../door';
import { RoomView } from '../tools/room-view';
import { startRooms } from './start-rooms';

const ANA = { member: 'm1', name: 'Ana', color: 0 };
const BEN = { member: 'm2', name: 'Ben', color: 1 };
const ROOM = { host: 'm1', access: 'ask' } as const;
const CEM_ASKS = [{ waiting: 'w1', name: 'Cem' }];

let notified: string[];
// The signals that take those notifications away again.
let untils: (AbortSignal | undefined)[];
let announced: string[];
let state: RoomState;
let events: RoomEvents;

// Ana hosts a room with nobody else in it, and her tool is closed.
beforeEach(async () => {
  [notified, announced, untils] = [[], [], []];
  const kernel = await startRooms(undefined, {
    // There is no workspace here to draw people in.
    sharing: { ...makeBaseStandIns().sharing, showPeople: () => undefined },
    notify: ({ words, until }) => {
      notified.push(words);
      untils.push(until);
    },
    announce: (words) => announced.push(words),
  });
  state = findRoomState(kernel.apiFor('rooms'));
  const nothing = () => undefined;
  events = makeRoomEvents(state, nothing);
  const room = { room: 'room-code-1234567', me: 'm1', isLive: true, askers: [], blocks: {} };
  show(state, { kind: 'in', ...ROOM, ...room, members: [ANA] });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

function openTool() {
  return render(<RoomView api={state.api} toolWindow={makeToolWindowStandIn()} />);
}

function benComes(): void {
  act(() => {
    events.onPeople({ members: [ANA, BEN], ...ROOM });
  });
}

// happy-dom has no layout, so the test says what lies on top at the middle of the row.
function cemAsks(findOnTop: () => Element | null): void {
  document.elementFromPoint = findOnTop;
  act(() => {
    events.onAsking(CEM_ASKS);
  });
  vi.runAllTimers();
}

test('with the tool closed, a notification says who joined', () => {
  benComes();

  expect(notified).toEqual(['Ben joined your room.']);
});

test('with the tool open, who joined is only said out loud', () => {
  openTool();
  benComes();

  expect([notified, announced]).toEqual([[], ['Ben joined your room.']]);
});

test('a notification says who left, but not of someone who only reloads the page', () => {
  benComes();
  events.onPeople({ members: [ANA], ...ROOM });
  events.onPeople({ members: [ANA, { ...BEN, member: 'm3' }], ...ROOM });
  vi.runAllTimers();
  expect(notified).toEqual(['Ben joined your room.']);

  events.onPeople({ members: [ANA], ...ROOM });
  vi.runAllTimers();

  expect(notified).toEqual(['Ben joined your room.', 'Ben left your room.']);
});

test('a minimized tool counts as closed', () => {
  openTool().container.inert = true;
  benComes();

  expect(notified).toEqual(['Ben joined your room.']);
});

test('with the tool closed, a notification says who asks to join', () => {
  cemAsks(() => null);

  expect(notified).toEqual(['Cem wants to join your room.']);
});

test('while the row with Let in is in view, who asks is only said out loud', () => {
  openTool();
  cemAsks(() => screen.getByRole('button', { name: 'Let in: Cem' }));

  expect([notified, announced]).toEqual([[], ['Cem wants to join your room.']]);
});

test('a row that is scrolled away or covered still gives a notification', () => {
  openTool();
  cemAsks(() => document.body);

  expect(notified).toEqual(['Cem wants to join your room.']);
});

test('the notification about someone who asks stays until they no longer wait', () => {
  cemAsks(() => null);
  events.onAsking([...CEM_ASKS, { waiting: 'w2', name: 'Dee' }]);
  expect(untils[0]?.aborted).toBe(false);

  events.onAsking([{ waiting: 'w2', name: 'Dee' }]);

  expect(untils[0]?.aborted).toBe(true);
});

test('two people of one name who ask are told apart, and keep what they are called', () => {
  openTool();
  const second = { waiting: 'w2', name: 'Cem' };
  // This name holds a joiner nobody can see.
  const third = { waiting: 'w3', name: 'C\u200dem' };
  cemAsks(() => null);
  act(() => {
    events.onAsking([...CEM_ASKS, second, third]);
  });
  vi.runAllTimers();
  expect(notified).toEqual([
    'Cem wants to join your room.',
    'Cem (2) wants to join your room.',
    'C\u200dem (3) wants to join your room.',
  ]);

  act(() => {
    events.onAsking([second, third]);
  });

  expect(screen.getByRole('button', { name: 'Let in: Cem (2)' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Let in: Cem' })).toBeNull();
});

test('someone who starts to wait for the host hears so', () => {
  vi.stubGlobal('EventSource', EventTarget);
  const place = { waiting: 'w1', key: 'secret' };
  waitAtDoor(state, { address: 'http://rooms.test', room: 'r', place, comeIn: () => undefined });
  vi.unstubAllGlobals();

  expect(announced).toEqual(['Waiting for the host to let you in…']);
});
