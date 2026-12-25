import type { FocusEvent, KeyboardEvent } from 'react';
import { computerKeyStep } from '../piano';
import { pressPianoKey, releaseKeys, releasePianoKey } from '../player';
import type { Player } from '../player';

const ID_START = 'computer/';
const MILLISECONDS_PER_SECOND = 1000;

// A list opened from the tool is elsewhere on the page, though its keys reach the tool too.
function isInsideTool(event: KeyboardEvent): boolean {
  return event.target instanceof Node && event.currentTarget.contains(event.target);
}

/** Plays the letter keys as a piano, in the octave the song asks for. Keys with Ctrl, Alt or Command are left to the app. */
export function computerKeyHandlers(player: Player) {
  return {
    onKeyDown: (event: KeyboardEvent) => {
      const step = computerKeyStep(event.code);
      const isShortcut = event.ctrlKey || event.altKey || event.metaKey;
      if (step === undefined || isShortcut || event.repeat || !isInsideTool(event)) return;
      const pageTime = event.timeStamp / MILLISECONDS_PER_SECOND;
      const id = `${ID_START}${event.code}`;
      pressPianoKey(player, { id, key: step, pageTime, hasOctave: false });
    },
    onKeyUp: (event: KeyboardEvent) => {
      releasePianoKey(player, `${ID_START}${event.code}`);
    },
    // A key let go after the focus left sends the tool no key-up.
    onBlur: (event: FocusEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget)) releaseKeys(player, ID_START);
    },
  };
}
