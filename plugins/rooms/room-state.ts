import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { Member, Seat } from './read-answers';
import type { RoomEvents, RoomLine } from './room-line';

/** What the Live room tool shows: not in a room, perhaps with an invitation or a problem; busy; or in one. */
export type RoomShown =
  | { kind: 'out'; invitedTo?: string; problem?: string }
  | { kind: 'busy' }
  | {
      kind: 'in';
      room: string;
      me: string;
      isLive: boolean;
      members: readonly Member[];
      // The block each member changed last, by member id.
      blocks: Readonly<Record<string, string>>;
    };

/** The room this app is in, if any, and the views that show it. */
export type RoomState = {
  api: PluginApi;
  server: ServerCheckService;
  shown: RoomShown;
  line: RoomLine | undefined;
  // The open project the room shares: opening another one leaves the room.
  project: string;
  listeners: Set<() => void>;
};

// A tool view gets only the plugin's `api`, so it finds the state by it.
const states = new WeakMap<PluginApi, RoomState>();

export function makeRoomState(api: PluginApi): RoomState {
  const server = api.services.get<ServerCheckService>('server-check');
  const state: RoomState = {
    api,
    server,
    shown: { kind: 'out' },
    line: undefined,
    project: '',
    listeners: new Set(),
  };
  states.set(api, state);
  return state;
}

export function findRoomState(api: PluginApi): RoomState {
  const state = states.get(api);
  if (state === undefined) throw new Error('The rooms plugin has not started');
  return state;
}

export function show(state: RoomState, shown: RoomShown): void {
  state.shown = shown;
  for (const listener of state.listeners) listener();
}

function change(state: RoomState, part: Partial<Extract<RoomShown, { kind: 'in' }>>): void {
  if (state.shown.kind === 'in') show(state, { ...state.shown, ...part });
}

// Says who came and who left. The first list only says who is there, so it stays quiet.
function tellWhoMoved(state: RoomState, now: readonly Member[]): void {
  if (state.shown.kind !== 'in' || state.shown.members.length === 0) return;
  const { members: before, me } = state.shown;
  const isNew = now.some(
    ({ member }) => member !== me && !before.some((old) => old.member === member),
  );
  const isGone = before.some((old) => !now.some(({ member }) => member === old.member));
  if (isNew) state.api.notify('someoneJoined');
  else if (isGone) state.api.announce('someoneLeft');
}

/** What the open room tells the tool and the learner. */
export function makeRoomEvents(
  state: RoomState,
  remember: (seat: Seat) => void,
  onEnd: () => void,
): RoomEvents {
  const { api } = state;
  return {
    onLive: (isLive) => {
      change(state, { isLive });
    },
    onMembers: (members) => {
      tellWhoMoved(state, members);
      change(state, { members });
    },
    onStep: (from, block) => {
      if (state.shown.kind !== 'in' || block === undefined) return;
      change(state, { blocks: { ...state.shown.blocks, [from]: block } });
    },
    onDropped: () => {
      api.notify('dropped', { kind: 'warning' });
    },
    onTooBig: () => {
      api.notify('tooBig', { kind: 'warning' });
    },
    onSeat: (seat) => {
      change(state, { me: seat.member });
      remember(seat);
    },
    onEnd,
  };
}
