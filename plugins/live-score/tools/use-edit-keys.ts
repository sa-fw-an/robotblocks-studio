import { useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { NOTE } from './use-note-keys';

/** What the keys do to a picked note: the words to show, or undefined when a key changes nothing there. */
type KeyEdit = (note: Element, key: string) => string | undefined;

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
  // A key it uses is kept from the arrow keys that move between notes.
  const onKeyDown = (event: KeyboardEvent) => {
    const note = event.target instanceof Element ? event.target.closest(NOTE) : null;
    if (note === null) return;
    const isPicked = picked.current === note;
    if (event.key === ' ') {
      event.preventDefault();
      if (isPicked) dropPick();
      else pick(note);
      return;
    }
    if (!isPicked) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dropPick();
      return;
    }
    const words = edit(note, event.shiftKey ? `Shift+${event.key}` : event.key);
    if (words === undefined) return;
    event.preventDefault();
    say(words);
  };
  return { onFocus, onKeyDown };
}
