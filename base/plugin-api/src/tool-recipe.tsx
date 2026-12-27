import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, ReactNode } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';
import { useKeepFocus } from './keep-focus';

/** One thing a tool can do: its words, an icon if it has one, and what pressing it does. */
export type ToolAction = {
  name: string;
  label: string;
  icon?: IconName;
  act: () => void;
  isDisabled?: boolean;
};

// These keys type nothing in a box, and neither the editor nor the app uses them.
const TOOL_PLAY_KEYS = 'Alt+Enter';

const MENU_ITEMS = '[role="menuitem"]:not(:disabled)';

// The base's tool window presses the first `rbs-tool-play` button on Alt+Enter, so every tool plays and stops from the keyboard.
function ActionButton({ action, className = '' }: { action: ToolAction; className?: string }) {
  const isPlayButton = action.icon === 'play' || action.icon === 'stop';
  const keys = isPlayButton ? TOOL_PLAY_KEYS : undefined;
  const playClass = isPlayButton ? ' rbs-tool-play' : '';
  // In a narrow window Undo shows only its icon, so the bar keeps to one row.
  const undoClass = action.icon === 'undo' ? ' rbs-tool-undo' : '';
  return (
    <button
      type="button"
      className={`${className}${playClass}${undoClass}`}
      aria-keyshortcuts={keys}
      data-tip={keys}
      disabled={action.isDisabled ?? false}
      onClick={action.act}
    >
      {action.icon !== undefined && <Icon name={action.icon} />}
      <span className="rbs-tool-words">{action.label}</span>
    </button>
  );
}

// Where the focus goes in a menu of `count` items: the arrows wrap round, Home and End go to the ends.
function itemAfterKey(key: string, index: number, count: number): number | undefined {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowUp') return (index - 1 + count) % count;
  return undefined;
}

function pressMenuKey(event: KeyboardEvent<HTMLDivElement>, close: () => void): void {
  if (event.key === 'Escape') {
    // Escape closes the menu only; it must not also close the tool window or stop the program.
    event.preventDefault();
    close();
    return;
  }
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(MENU_ITEMS)];
  const index = items.findIndex((item) => item === document.activeElement);
  const next = itemAfterKey(event.key, index, items.length);
  if (next === undefined) return;
  event.preventDefault();
  items[next]?.focus();
}

type MoreListProps = { label: string; items: ToolAction[]; close: () => void };

function MoreList({ label, items, close }: MoreListProps): ReactNode {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLButtonElement>(MENU_ITEMS)?.focus();
  }, []);
  return (
    <div ref={list} role="menu" aria-label={label} className="rbs-tool-menu">
      {items.map((item) => (
        <button
          key={item.name}
          type="button"
          role="menuitem"
          disabled={item.isDisabled ?? false}
          onClick={() => {
            close();
            item.act();
          }}
        >
          {item.icon !== undefined && <Icon name={item.icon} />}
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** What a tool's ⋯ menu shows: its button's words, and the less used actions inside. */
export type ToolMoreMenuProps = { label: string; items: ToolAction[] };

/** The ⋯ button and its menu of less used actions. Arrows move, Escape closes, and focus goes back to the button. */
export function ToolMoreMenu({ label, items }: ToolMoreMenuProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closeAndFocusButton = () => {
    setIsOpen(false);
    opener.current?.focus();
  };
  // Focus that leaves for somewhere else, like Tab or a click away, closes the menu and stays where it went.
  const closeWhenFocusLeaves = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
  };
  // With every action off, the focus stays on the button, so its keys count too.
  const pressKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isOpen) pressMenuKey(event, closeAndFocusButton);
  };
  // Safari gives a pressed button no focus but its parent, if that can have it. So this can, or the menu would close
  // before the press on one of its actions counts.
  return (
    <div className="rbs-tool-more" tabIndex={-1} onBlur={closeWhenFocusLeaves} onKeyDown={pressKey}>
      <button
        ref={opener}
        type="button"
        className="rbs-tool-quiet"
        aria-label={label}
        data-tip={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <Icon name="more" />
      </button>
      {isOpen && <MoreList label={label} items={items} close={closeAndFocusButton} />}
    </div>
  );
}

/** What a tool's action bar shows. A tool has exactly one main action, so `main` is one action, not a list. */
export type ToolActionsProps = {
  // The main action, like Play. It comes first, in the accent colour.
  main: ToolAction;
  others?: ToolAction[];
  // Less used actions, in a ⋯ menu at the end of the bar.
  more?: ToolMoreMenuProps;
};

/** A tool's action bar: its main action first, then the others, then the ⋯ menu. It wraps when the window is narrow. */
export function ToolActions({ main, others = [], more }: ToolActionsProps): ReactNode {
  const bar = useRef<HTMLDivElement>(null);
  useKeepFocus(bar);
  return (
    <div ref={bar} className="rbs-tool-actions">
      <ActionButton action={main} className="rbs-tool-main" />
      {others.map((action) => (
        <ActionButton key={action.name} action={action} />
      ))}
      {more !== undefined && <ToolMoreMenu {...more} />}
    </div>
  );
}

/** One choice of a row of chips: the value it stands for, and its words. */
export type ToolChoice = { value: string; label: string };

/** What a row of chips shows: its name for screen readers, the choices, and which one is chosen. */
export type ToolChoicesProps = {
  label: string;
  choices: ToolChoice[];
  chosen: string;
  onChoose: (value: string) => void;
};

/** A row of chips to pick one of a few choices, like a scale. The chosen chip is pressed, with a soft accent fill. */
export function ToolChoices({ label, choices, chosen, onChoose }: ToolChoicesProps): ReactNode {
  return (
    <div role="group" aria-label={label} className="rbs-tool-choices">
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === chosen}
          onClick={() => {
            onChoose(choice.value);
          }}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}

/** The words of a tool's status line, and whether they tell of a problem. */
export type ToolStatusLineProps = { words: string; isProblem?: boolean };

/** The small line at the foot of a tool that says how things went. Screen readers say each change when they are free. */
export function ToolStatusLine({ words, isProblem = false }: ToolStatusLineProps): ReactNode {
  return (
    <p
      role="status"
      aria-live="polite"
      className="rbs-tool-status"
      data-problem={isProblem || undefined}
    >
      {words}
    </p>
  );
}
