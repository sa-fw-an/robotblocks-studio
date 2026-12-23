import type { Seat } from './read-answers';

/** The room this tab is in, kept so a reload goes back to it. */
export type RememberedRoom = Seat & { project: string };

const NAME_KEY = 'rooms.name';
const ROOM_KEY = 'rooms.room';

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

/** Session storage belongs to one tab. A copied tab starts with the same, so `holdSeat` tells the two apart. */
export function rememberRoom(room: RememberedRoom): void {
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
