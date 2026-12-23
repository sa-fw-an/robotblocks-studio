import type { Seat } from './read-answers';

// The places this page holds.
const heldSeats = new Set<string>();

/** Holds a place in a room for this tab until it closes. False when another tab holds it, like the one this tab is a copy of. */
export function holdSeat({ room, member }: Seat): Promise<boolean> {
  const name = `rooms.${room}.${member}`;
  // Browsers have no locks on a page served over plain http.
  if (heldSeats.has(name) || !('locks' in navigator)) return Promise.resolve(true);
  return new Promise((resolve) => {
    void navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      if (lock === null) return undefined;
      heldSeats.add(name);
      // Never done, so the browser keeps the lock until the page goes.
      return new Promise<void>(() => undefined);
    });
  });
}
