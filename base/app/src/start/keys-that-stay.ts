import type { KeyboardEvent } from 'react';

// Keys that only move focus or change another key don't count as "any key".
const KEYS_THAT_STAY = ['Tab', 'Shift', 'Control', 'Alt', 'Meta'];

/** A key handler for the intro: any key but those that only move focus or change another key calls `leave`. */
export function leaveOnAnyKey(leave: () => void): (event: KeyboardEvent) => void {
  return (event) => {
    if (KEYS_THAT_STAY.includes(event.key)) return;
    // The key only leaves the intro; it must not also reach the window, where Space plays.
    event.preventDefault();
    leave();
  };
}
