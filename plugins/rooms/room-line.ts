import type { PluginApi, SharedProject } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { PlaceSender } from './place-sender';
import type { RoomStep, Seat } from './read-answers';
import type { Asker, Member, Places, RoomPeople } from './read-people';

/** After a lost stream the first try again waits this long. */
export const FIRST_RETRY_MS = 500;

// The server pings every 25 seconds, so a minute of quiet means a stream is gone.
export const QUIET_LIMIT_MS = 60_000;

/** What an open room tells the plugin. */
export type RoomEvents = {
  /** The connection is there, or a try to get it failed. */
  onLive: (isLive: boolean) => void;
  onPeople: (people: RoomPeople) => void;
  /** Everyone who waits to come in. Only the host hears it. */
  onAsking: (askers: Asker[]) => void;
  /** Where the others who moved are now. */
  onPlaces: (places: Places) => void;
  /** A step came in from this member, about this block. */
  onStep: (from: string, block: string | undefined) => void;
  /** Edits made here no longer fitted, because someone changed the same thing first. */
  onDropped: () => void;
  /** The server can't take the last edits made here: they are too big. */
  onTooBig: () => void;
  /** This app has a new place in the room. */
  onSeat: (seat: Seat) => void;
  /** The room is over for this app. `problem` is the text key that says why. */
  onEnd: (problem: string) => void;
  /** This app is no longer in the room, whatever the reason. */
  onClose: () => void;
};

/** An open room: the shared project, and the event stream that brings its steps. */
export type RoomLine = {
  api: PluginApi;
  server: ServerCheckService;
  // The server's address, or undefined after a reload, until the server is found.
  address: string | undefined;
  name: string;
  events: RoomEvents;
  seat: Seat;
  // Every member id this app has had in this room, so it knows its own steps after joining again.
  myIds: Set<string>;
  shared: SharedProject;
  members: Member[];
  places: PlaceSender;
  isLive: boolean;
  isClosed: boolean;
  // Steps that arrived and wait to be taken in.
  arrived: RoomStep[];
  isTaking: boolean;
  // Steps go out one call at a time. The next call waits until the last one's steps have come back.
  isSending: boolean;
  sentUntil: number;
  mostStepsACall: number;
  // The step count at the last snapshot this app sent or knows of.
  snapshotSeq: number;
  restarts: number;
  stream: EventSource | undefined;
  quietTimer: ReturnType<typeof setTimeout> | undefined;
  retryTimer: ReturnType<typeof setTimeout> | undefined;
  retryMs: number;
};

export function closeStream(line: RoomLine): void {
  line.stream?.close();
  line.stream = undefined;
  clearTimeout(line.quietTimer);
  clearTimeout(line.retryTimer);
}

/** True once the room is closed. A function, because the room can close during any wait. */
export function hasClosed(line: RoomLine): boolean {
  return line.isClosed;
}

/** Closes the room in this app. The project stays open, no longer shared. */
export function closeLine(line: RoomLine): void {
  line.isClosed = true;
  closeStream(line);
  line.places.stop();
  line.api.sharing.showPeople([]);
  line.shared.stop();
  line.events.onClose();
}

/** Closes the room because it is over for this app, and says why. */
export function endLine(line: RoomLine, problem = 'problems.ended'): void {
  if (line.isClosed) return;
  closeLine(line);
  line.events.onEnd(problem);
}
