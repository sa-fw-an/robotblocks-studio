import { useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { semitoneOfComputerKey } from './key-layout';
import type { PianoKey } from './key-layout';
import { pitchKey } from './tool-keys';
import type { KeyHands, ToolKey } from './tool-keys';

// The key left of the bottom row, which no piano key uses, adds a rest. By its place, so it is Y on a German keyboard.
const REST_CODE = 'KeyZ';

/** What the computer keys do besides playing: add a rest, and stop waiting for a picked note's new keys. */
type OtherKeys = { addRest: () => void; isReplacing: boolean; stopReplacing: () => void };

// Keys play only while the tool has focus, never while typing in its tempo box or picking from an open list, which is outside the tool on the page.
function isForTool(event: KeyboardEvent): boolean {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return false;
  const { target } = event;
  if (target instanceof HTMLInputElement || !(target instanceof Node)) return false;
  return event.currentTarget.contains(target);
}

/** The tool's key handlers: the computer keys play and record like the on-screen keys. */
export function useComputerKeys(hands: KeyHands, keys: readonly PianoKey[], other: OtherKeys) {
  // The key each computer key played, by its place, so letting go after an octave change lets go of that one.
  const playedByCode = useRef(new Map<string, ToolKey>());
  return {
    onKeyDown: (event: KeyboardEvent) => {
      if (!isForTool(event)) return;
      if (event.code === REST_CODE) other.addRest();
      if (event.key === 'Escape' && other.isReplacing) {
        // This Escape only lets the note be; the next one closes the tool.
        event.preventDefault();
        other.stopReplacing();
      }
      const semitone = semitoneOfComputerKey(event.code, keys);
      if (semitone === undefined || playedByCode.current.has(event.code)) return;
      playedByCode.current.set(event.code, pitchKey(semitone));
      hands.pressKey(pitchKey(semitone));
    },
    onKeyUp: (event: KeyboardEvent) => {
      const played = playedByCode.current.get(event.code);
      if (played === undefined) return;
      playedByCode.current.delete(event.code);
      hands.releaseKey(played);
    },
    // A key let go after focus leaves the tool sends it no key up, so its keys are let go now.
    onBlur: (event: FocusEvent) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      for (const played of playedByCode.current.values()) hands.releaseKey(played);
      playedByCode.current.clear();
    },
  };
}
