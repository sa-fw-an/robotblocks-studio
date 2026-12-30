// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { SharedProject } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeRoom } from '../room-actions';
import { findRoomState } from '../room-state';
import type { RoomState } from '../room-state';
import { RoomView } from '../tools/room-view';
import { startRooms } from './start-rooms';

const TAKEN_OUT = /The host took you out/;

const SHARED: SharedProject = {
  seq: () => 0,
  waiting: () => [],
  agreedText: () => '{}',
  receive: () => ({ dropped: 0 }),
  dropFirstWaiting: () => ({ dropped: 0 }),
  isOn: () => true,
  stop: () => undefined,
};

let stream: EventTarget;
let notified: string[];
let state: RoomState;

function hearEventsOn(opened: EventTarget): void {
  stream = opened;
}

beforeEach(async () => {
  notified = [];
  vi.stubGlobal('navigator', {});
  vi.stubGlobal(
    'EventSource',
    class extends EventTarget {
      constructor() {
        super();
        hearEventsOn(this);
      }
      close = () => undefined;
    },
  );
  const seat = { room: 'room-code-1234567', member: 'm1', key: 'key', pass: 'pass' };
  const base = makeBaseStandIns();
  const kernel = await startRooms(
    { isOk: true, value: seat },
    {
      program: { ...base.program, read: () => EMPTY_PROJECT },
      sharing: {
        ...base.sharing,
        start: () => SHARED,
        showPeople: () => undefined,
        watchPlace: () => () => undefined,
      },
      notify: ({ words }) => {
        notified.push(words);
      },
    },
  );
  state = findRoomState(kernel.apiFor('rooms'));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function takeOut(): Promise<void> {
  await act(() => makeRoom(state, 'Ben'));
  act(() => {
    stream.dispatchEvent(new MessageEvent('removed', { data: '{}' }));
  });
}

test('with the tool open, only the tool says that the host took you out', async () => {
  render(<RoomView api={state.api} toolWindow={makeToolWindowStandIn()} />);

  await takeOut();

  expect(screen.getByRole('status').textContent).toMatch(TAKEN_OUT);
  expect(notified).toEqual([]);
});

test('with the tool closed, a notification says that the host took you out', async () => {
  await takeOut();

  expect(notified).toEqual([expect.stringMatching(TAKEN_OUT)]);
});
