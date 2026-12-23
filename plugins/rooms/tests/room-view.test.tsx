// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, expect, test } from 'vitest';
import type { ServerAnswer } from '../../server-check/services';
import { findRoomState, show } from '../room-state';
import { RoomView } from '../tools/room-view';
import { startRooms } from './start-rooms';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function showTool(answer?: ServerAnswer) {
  const kernel = await startRooms(answer);
  const api = kernel.apiFor('rooms');
  render(<RoomView api={api} toolWindow={makeToolWindowStandIn()} />);
  return findRoomState(api);
}

test('joining needs a name', async () => {
  const state = await showTool({ isOk: false, error: 'no-room' });
  act(() => {
    show(state, { kind: 'out', invitedTo: 'room-code-1234567' });
  });
  const join = screen.getByRole<HTMLButtonElement>('button', { name: 'Join the room' });
  expect(join.disabled).toBe(true);

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana' } });
  fireEvent.click(join);

  await waitFor(() => {
    expect(screen.getByRole('status').textContent).toMatch('This room is over');
  });
});

test('in a room it shows the link, who is here, and the lost connection', async () => {
  const state = await showTool();
  act(() => {
    show(state, {
      kind: 'in',
      room: 'room-code-1234567',
      me: 'm1',
      isLive: false,
      members: [
        { member: 'm1', name: 'Ana' },
        { member: 'm2', name: 'Ben' },
      ],
      blocks: {},
    });
  });

  expect(screen.getByRole<HTMLInputElement>('textbox').value).toMatch('?room=room-code-1234567');
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'AnaYou',
    'Ben',
  ]);
  expect(screen.getByRole('status').textContent).toMatch('connection is lost');
});
