import { useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { NOTE } from './use-note-keys';

/** What the keys do to a picked note: the words to show, or undefined when a key changes nothing there. */
type KeyEdit = (note: Element, key: string) => string | undefined;

// While a note is picked, Up and Down change it and never move to another staff (11 §6.4).
const PICKED_KEYS = ['ArrowUp', 'ArrowDown'];

/** Lets the keyboard change a note: Space picks it, then its keys change it; Escape or leaving it drops the pick. */
export function useEditKeys(edit: KeyEdit, say: (words: string) => void) {
  const picked = useRef<Element | null>(null);
  const dropPick = () => {
    picked.current?.removeAttribute('aria-pressed');
    picked.current = null;
  };
  const pick = (note: Element) => {
    dropPick();
    picked.current = note;
    note.setAttribute('aria-pressed', 'true');
  };
  const onFocus = (event: FocusEvent) => {
    if (event.target.closest(NOTE) !== picked.current) dropPick();
  };
  // Space picks or drops; Escape drops. Gives whether it used the key.
  const pickKey = (note: Element, key: string): boolean => {
    if (key === ' ') {
      if (picked.current === note) dropPick();
      else pick(note);
      return true;
    }
    if (key !== 'Escape' || picked.current !== note) return false;
    dropPick();
    return true;
  };
  // A key it uses is kept from the arrow keys that move between notes, and from the window.
  const onKeyDown = (event: KeyboardEvent) => {
    const note = event.target instanceof Element ? event.target.closest(NOTE) : null;
    if (note === null) return;
    if (pickKey(note, event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (picked.current !== note) return;
    const words = edit(note, event.shiftKey ? `Shift+${event.key}` : event.key);
    if (words !== undefined || PICKED_KEYS.includes(event.key)) event.preventDefault();
    if (words !== undefined) say(words);
  };
  return { onFocus, onKeyDown };
}
