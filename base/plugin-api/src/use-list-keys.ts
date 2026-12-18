import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { choiceAfterKey, findTypedChoice } from './dropdown-keys';
import type { DropdownOption } from './dropdown-options';

type ListKeyActions = {
  options: readonly DropdownOption[];
  activeIndex: number;
  setActiveIndex: (index: number) => void;
  choose: (value: string) => void;
  closeAndFocusButton: () => void;
};

// Letters typed closer together than this search as one word, like "fr" for French.
const TYPING_PAUSE_MS = 500;

function isLetterKey(event: KeyboardEvent): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
}

function useTypeToFind(labels: readonly string[]) {
  const typing = useRef({ typed: '', at: -Infinity });
  return (letter: string, time: number, activeIndex: number): number | undefined => {
    const isSameWord = time - typing.current.at < TYPING_PAUSE_MS;
    const typed = isSameWord ? typing.current.typed + letter : letter;
    typing.current = { typed, at: time };
    // A new word looks from the next choice, so pressing one letter again steps through its choices.
    return findTypedChoice(labels, typed, isSameWord ? activeIndex : activeIndex + 1);
  };
}

/** The key handler of an open dropdown list: arrows, Home, End, typed letters, Enter, Space, Escape and Tab. */
export function useListKeys(actions: ListKeyActions) {
  const labels = actions.options.map((option) => option.label);
  const findTyped = useTypeToFind(labels);
  return (event: KeyboardEvent<HTMLElement>) => {
    // Escape closes the list only; it must not also close the tool window or dialog around it.
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      actions.closeAndFocusButton();
      return;
    }
    // Tab goes on from the button, as if the list were never there, so no preventDefault.
    if (event.key === 'Tab') {
      actions.closeAndFocusButton();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = actions.options[actions.activeIndex];
      if (option !== undefined) actions.choose(option.value);
      return;
    }
    const next = isLetterKey(event)
      ? findTyped(event.key, event.timeStamp, actions.activeIndex)
      : choiceAfterKey(event.key, actions.activeIndex, labels.length);
    if (next === undefined) return;
    event.preventDefault();
    actions.setActiveIndex(next);
  };
}
