import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

/** Props for a text box whose Enter does something. An Enter that ends a composition, as when
 * typing Japanese, only finishes the word. Spread them on the box. */
export function useEnterKeys(onEnter: (event: KeyboardEvent<HTMLInputElement>) => void) {
  // Safari ends the composition before that Enter arrives, so its end is remembered until the key comes up.
  const hasJustComposed = useRef(false);
  return {
    onCompositionEnd: () => {
      hasJustComposed.current = true;
    },
    onKeyUp: () => {
      hasJustComposed.current = false;
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter') return;
      if (event.nativeEvent.isComposing || hasJustComposed.current) return;
      event.preventDefault();
      onEnter(event);
    },
  };
}
