import type { Project, WaitingStep } from '@rbs/plugin-api';
import type { Seat } from './read-answers';
import type { RoomLine } from './room-line';

/** The room this tab is in, kept so a reload goes back to it: its place there, the open project's id, that project
 * after step `seq`, the steps the room doesn't have yet, and every member id this tab has had. */
export type RememberedRoom = {
  seat: Seat;
  projectId: string;
  seq: number;
  agreedText: string;
  waiting: readonly WaitingStep[];
  myIds: readonly string[];
  // When this tab left the page or the plugin stopped, and what was in the project then.
  left?: { at: string; content: string };
};

const NAME_KEY = 'rooms.name';
const ROOM_KEY = 'rooms.place';
const HIDE_PEOPLE_KEY = 'rooms.hidePeople';

// A browser may refuse storage, like in a private window. Then nothing is remembered, and rooms still work.
function tryStorage<Value>(use: () => Value): Value | undefined {
  try {
    return use();
  } catch {
    return undefined;
  }
}

export function readName(): string {
  return tryStorage(() => localStorage.getItem(NAME_KEY)) ?? '';
}

export function rememberName(name: string): void {
  tryStorage(() => {
    localStorage.setItem(NAME_KEY, name);
  });
}

/** Whether this person chose not to see where the others are. */
export function readIsHidingPeople(): boolean {
  return tryStorage(() => localStorage.getItem(HIDE_PEOPLE_KEY)) === 'yes';
}

export function rememberIsHidingPeople(isHiding: boolean): void {
  tryStorage(() => {
    localStorage.setItem(HIDE_PEOPLE_KEY, isHiding ? 'yes' : 'no');
  });
}

// What the blocks and settings are, whatever order their fields are kept in.
function contentOf({ settings, pluginData, assets, stacks, blocks }: Project): string {
  return JSON.stringify(
    { settings, pluginData, assets, stacks, blocks },
    (_field, value: unknown) =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).toSorted(([one], [other]) => (one < other ? -1 : 1)),
          )
        : value,
  );
}

/** Whether the open project got other edits after this tab left the room, like in another tab. */
export function hasOtherEdits(open: Project, { left }: RememberedRoom): boolean {
  return left !== undefined && open.modified > left.at && contentOf(open) !== left.content;
}

/** Keeps the room when this tab goes away from it, perhaps to come back. */
export function rememberLeaving(line: RoomLine): void {
  const content = contentOf(line.api.program.read());
  rememberRoom(line, { at: new Date().toISOString(), content });
}

/** Keeps the room as this tab has it now. Session storage belongs to one tab. A copied tab starts with the same, so
 * `holdSeat` tells the two apart. */
export function rememberRoom(
  { api, seat, shared, myIds }: RoomLine,
  left?: RememberedRoom['left'],
): void {
  const room: RememberedRoom = {
    seat,
    projectId: api.program.read().id,
    seq: shared.seq(),
    agreedText: shared.agreedText(),
    waiting: shared.waiting(),
    myIds: [...myIds],
    ...(left && { left }),
  };
  // An older one lacks the newest edits, so when this one has no space, a reload leaves the room and keeps the project.
  forgetRoom();
  tryStorage(() => {
    sessionStorage.setItem(ROOM_KEY, JSON.stringify(room));
  });
}

export function forgetRoom(): void {
  tryStorage(() => {
    sessionStorage.removeItem(ROOM_KEY);
  });
}

export function readRememberedRoom(): RememberedRoom | undefined {
  const text = tryStorage(() => sessionStorage.getItem(ROOM_KEY)) ?? null;
  // Only `rememberRoom` writes this key, on this page's own storage.
  return text === null ? undefined : (JSON.parse(text) as RememberedRoom);
}
