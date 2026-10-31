import { useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { NOTE } from './use-note-keys';

/** Changes a picked note by a key, like `ArrowUp` or `Shift+ArrowLeft`; gives whether it used the key. */
type KeyEdit = (note: Element, key: string) => boolean;

// While a note is picked, Up and Down change it and never move to another staff (11 §6.4).
const PICKED_KEYS = ['ArrowUp', 'ArrowDown'];

/** Lets the keyboard change a note: Space picks it (and `onPick` hears it), then its keys change it; Escape or leaving it drops the pick. */
export function useEditKeys(edit: KeyEdit, onPick: (note: Element) => void) {
  const picked = useRef<Element | null>(null);
  const dropPick = () => {
    picked.current?.removeAttribute('aria-pressed');
    picked.current = null;
  };
  const onFocus = (event: FocusEvent) => {
    if (event.target.closest(NOTE) !== picked.current) dropPick();
  };
  // Space picks or drops; Escape drops. Gives whether it used the key.
  const pickKey = (note: Element, key: string): boolean => {
    const wasPicked = picked.current === note;
    if (key !== ' ' && !(key === 'Escape' && wasPicked)) return false;
    dropPick();
    if (key === ' ' && !wasPicked) {
      picked.current = note;
      note.setAttribute('aria-pressed', 'true');
      onPick(note);
    }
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
    const isUsed = edit(note, event.shiftKey ? `Shift+${event.key}` : event.key);
    if (isUsed || PICKED_KEYS.includes(event.key)) event.preventDefault();
  };
  return { onFocus, onKeyDown };
}
