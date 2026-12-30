import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { DoorPlace } from './read-answers';
import type { Access, Member, Places } from './read-people';
import { readIsHidingPeople } from './remembered';
import type { RoomLine } from './room-line';
import type { ShownAsker } from './tell-apart';

/** What the Live room tool shows: not in a room, perhaps with an invitation, a problem or a room being opened; waiting for the host of one; or in one. */
export type RoomShown =
  | {
      kind: 'out';
      invitedTo?: string;
      needsPassword?: boolean;
      // This app may come in: the host let it in, or it was in the room before.
      pass?: string | undefined;
      problem?: string | undefined;
      isBusy?: boolean;
    }
  | { kind: 'waiting'; room: string; place: DoorPlace }
  | {
      kind: 'in';
      room: string;
      me: string;
      isLive: boolean;
      // Until the first connection is there, or could not be made.
      isOpening?: boolean;
      members: readonly Member[];
      // The host's member id.
      host: string;
      access: Access;
      // Who waits to come in. Only the host is told.
      askers: readonly ShownAsker[];
      // The block each member selected or changed last, by member id.
      blocks: Readonly<Record<string, string>>;
    };

/** The room this app is in, if any, and the views that show it. */
export type RoomState = {
  api: PluginApi;
  server: ServerCheckService;
  // Ends listening to the server's connection, which goes on after this plugin stops.
  stopWatching: (() => void) | undefined;
  // Ends hearing the page go away.
  stopHearing: (() => void) | undefined;
  shown: RoomShown;
  line: RoomLine | undefined;
  // The event stream while this app waits for a host to let it in.
  door: EventSource | undefined;
  doorTimer: ReturnType<typeof setTimeout> | undefined;
  // Where the others are. Not in `shown`: it changes many times a second, and the tool doesn't show it.
  places: Places;
  isHidingPeople: boolean;
  // The names of people this host let in, who have not come in yet.
  letIn: Set<string>;
  // The names of people who just left, each with the timer that says so. A reload brings them straight back.
  leaving: Map<string, ReturnType<typeof setTimeout>>;
  // The tool on the page, while it is open or minimized.
  view: HTMLElement | undefined;
  listeners: Set<() => void>;
};

// A tool view gets only the plugin's `api`, so it finds the state by it.
const states = new WeakMap<PluginApi, RoomState>();

export function makeRoomState(api: PluginApi): RoomState {
  const server = api.services.get<ServerCheckService>('server-check');
  const state: RoomState = {
    api,
    server,
    stopWatching: undefined,
    stopHearing: undefined,
    shown: { kind: 'out' },
    line: undefined,
    door: undefined,
    doorTimer: undefined,
    places: {},
    isHidingPeople: readIsHidingPeople(),
    letIn: new Set(),
    leaving: new Map(),
    view: undefined,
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
