import type { PluginApi, SharedProject } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { Member, RoomStep, Seat } from './read-answers';

/** After a lost stream the first try again waits this long. */
export const FIRST_RETRY_MS = 500;

/** What an open room tells the plugin. */
export type RoomEvents = {
  onLive: (isLive: boolean) => void;
  onMembers: (members: Member[]) => void;
  /** A step came in from this member, about this block. */
  onStep: (from: string, block: string | undefined) => void;
  /** Edits made here no longer fitted, because someone changed the same thing first. */
  onDropped: () => void;
  /** The server can't take the last edits made here: they are too big. */
  onTooBig: () => void;
  /** This app has a new place in the room. */
  onSeat: (seat: Seat) => void;
  /** The room is over. */
  onEnd: () => void;
};

/** An open room: the shared project, and the event stream that brings its steps. */
export type RoomLine = {
  api: PluginApi;
  server: ServerCheckService;
  // The server's address when the room opened.
  address: string;
  name: string;
  events: RoomEvents;
  seat: Seat;
  // Every member id this app has had in this room, so it knows its own steps after joining again.
  myIds: Set<string>;
  shared: SharedProject;
  members: Member[];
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
  line.shared.stop();
}

/** Closes the room because it is over, and says so. */
export function endLine(line: RoomLine): void {
  if (line.isClosed) return;
  closeLine(line);
  line.events.onEnd();
}
