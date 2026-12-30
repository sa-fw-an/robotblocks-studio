// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import type { QrCodeService } from '../../qr-code/services';
import type { ServerAnswer } from '../../server-check/services';
import { findRoomState, show } from '../room-state';
import type { RoomShown, RoomState } from '../room-state';
import { RoomView } from '../tools/room-view';
import { startRooms } from './start-rooms';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// There is no workspace here to draw people in.
const sharing = { ...makeBaseStandIns().sharing, showPeople: () => undefined };

async function showTool(answer?: ServerAnswer, showQrCode?: QrCodeService['show']) {
  const kernel = await startRooms(answer, { sharing }, undefined, showQrCode);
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

test('a server with too much to do says it has no space now, not that it is gone', async () => {
  const state = await showTool({ isOk: false, error: 'busy' });
  act(() => {
    show(state, { kind: 'out', invitedTo: 'room-code-1234567' });
  });

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Join the room' }));

  await waitFor(() => {
    expect(screen.getByRole('status').textContent).toMatch('The server has no space');
  });
});

const ANA_HOSTS: Extract<RoomShown, { kind: 'in' }> = {
  kind: 'in',
  room: 'room-code-1234567',
  me: 'm1',
  isLive: true,
  host: 'm1',
  access: 'open',
  askers: [],
  members: [
    { member: 'm1', name: 'Ana', color: 0 },
    { member: 'm2', name: 'Ben', color: 1 },
  ],
  blocks: {},
};

async function showRoom(shown: RoomShown, showQrCode?: QrCodeService['show']): Promise<RoomState> {
  const state = await showTool(undefined, showQrCode);
  act(() => {
    show(state, shown);
  });
  return state;
}

test('in a room it shows the link, who is here, and the lost connection', async () => {
  await showRoom({ ...ANA_HOSTS, isLive: false });

  expect(screen.getByRole<HTMLInputElement>('textbox').value).toMatch('?room=room-code-1234567');
  const people = screen.getAllByRole('listitem').map((item) => item.textContent);
  expect(people).toEqual(['AnaYouHost', 'BenRemove']);
  expect(screen.getByRole('status').textContent).toMatch('connection is lost');
});

test('a QR code holds only the link of the room', async () => {
  const show = vi.fn();
  await showRoom({ ...ANA_HOSTS, access: 'password' }, show);
  fireEvent.click(screen.getByRole('button', { name: 'Show QR code' }));
  const link = new URL('./?room=room-code-1234567', location.href).href;
  expect(show).toHaveBeenCalledWith({ link, title: 'Link to this room' });
});

test('a room with a password can be made once the password is long enough', async () => {
  await showTool();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ana' } });
  expect(screen.queryByLabelText(/New password/)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'People with the password' }));
  const make = screen.getByRole<HTMLButtonElement>('button', { name: 'Make a room' });
  fireEvent.change(screen.getByLabelText(/New password/), { target: { value: 'abcde' } });
  expect(make.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/New password/), { target: { value: 'abcdef' } });

  expect(make.disabled).toBe(false);
});

test('someone who waits can stop waiting', async () => {
  const place = { waiting: 'w1', key: 'secret' };
  await showRoom({ kind: 'waiting', room: 'room-code-1234567', place });
  expect(screen.getByRole('status').textContent).toMatch('Waiting for the host');

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(screen.getByRole('button', { name: 'Join the room' })).toBeDefined();
});

test('the host sees who waits, with buttons to answer', async () => {
  await showRoom({ ...ANA_HOSTS, askers: [{ waiting: 'w1', name: 'Cem', label: 'Cem' }] });

  expect(screen.getByRole('button', { name: 'Let in: Cem' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Turn away: Cem' })).toBeDefined();
});

test('removing someone asks first, and says how to keep them out', async () => {
  await showRoom(ANA_HOSTS);
  fireEvent.click(screen.getByRole('button', { name: 'Remove: Ben' }));

  const question = screen.getByRole('alertdialog', { name: 'Remove Ben?' });
  expect(question.textContent).toMatch('change who can join, or set a new password');
});

test('someone who is not the host can remove nobody, and only reads who can join', async () => {
  await showRoom({ ...ANA_HOSTS, host: 'm2', access: 'ask' });

  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Anyone with the link' })).toBeNull();
  expect(screen.getByText('People the host lets in')).toBeDefined();
});

test('the choice to hide where the others are is kept on this computer', async () => {
  await showRoom(ANA_HOSTS);
  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByRole<HTMLInputElement>('switch').checked).toBe(false);

  const later = await startRooms();
  expect(findRoomState(later.apiFor('rooms')).isHidingPeople).toBe(true);
});

test('an invitation can be put away, to make a room instead', async () => {
  await showRoom({ kind: 'out', invitedTo: 'room-code-1234567' });

  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));

  expect(screen.getByRole('button', { name: 'Make a room' })).toBeDefined();
});

test('until a new password is set, the tool says the link is still enough', async () => {
  await showRoom(ANA_HOSTS);
  const stillOpen = /still join until you set a password/;
  expect(screen.queryByText(stillOpen)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'People with the password' }));

  expect(screen.getByText(stillOpen)).toBeDefined();
});
