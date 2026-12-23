import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { closeDoor } from './door';
import { goBackToRoom, leaveRoom } from './room-actions';
import { closeLine, endLine } from './room-line';
import { forgetRoomLink, readRoomLink } from './room-link';
import { findRoomState, makeRoomState, show } from './room-state';
import type { RoomState } from './room-state';
import { RoomView } from './tools/room-view';

const MIN_WIDTH = 340;
const MIN_HEIGHT = 320;
// Just before Ask (830).
const BUTTON_ORDER = 820;

// A link to a room opens the tool with the invitation, which asks for a name before anything opens.
function openInvitation(state: RoomState): void {
  // Plugins also start in Node for tests, where there is no page address to read.
  if (typeof location === 'undefined') return;
  const invitedTo = readRoomLink(location.search);
  if (invitedTo === undefined) return;
  forgetRoomLink();
  show(state, { kind: 'out', invitedTo });
  state.api.tools.open('room');
}

function start(api: PluginApi): void {
  const state = makeRoomState(api);
  state.stopWatching = state.server.watchFeature('rooms', (found) => {
    if (!found.isOn) return;
    // The rooms are at the old address, so this one is over here.
    if (state.line !== undefined && state.line.address !== found.address) endLine(state.line);
    openInvitation(state);
    void goBackToRoom(state);
  });
  api.messages.on('program.opened', () => {
    if (state.line === undefined) void goBackToRoom(state);
    else leaveRoom(state);
  });
  api.messages.on('program.undoDropped', () => {
    api.notify('undoDropped', { kind: 'warning' });
  });
}

export default definePlugin({
  tools: [
    {
      name: 'room',
      title: 'rooms.title',
      description: 'rooms.toolLine',
      icon: 'addPerson',
      view: RoomView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  pieces: [
    {
      name: 'room',
      space: 'toolbar.end',
      order: BUTTON_ORDER,
      label: 'rooms.title',
      icon: 'addPerson',
      act: (api) => {
        api.tools.open('room');
      },
    },
  ],
  start,
  // The place in the room stays remembered, so a plugin set change goes straight back to it.
  stop(api) {
    const state = findRoomState(api);
    state.stopWatching?.();
    closeDoor(state);
    if (state.line !== undefined) closeLine(state.line);
    // Takes away the notifications about people who ask.
    show(state, { kind: 'out' });
  },
});
