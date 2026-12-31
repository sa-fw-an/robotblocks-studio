import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { choiceAfterKey } from './dropdown-keys';
import {
  closeWhenFocusLeaves,
  focusOnPress,
  useCloseOnPageMove,
  useListSpot,
} from './dropdown-list';
import { Icon } from './icons';
import type { IconName } from './icons';

/** One row of a choice menu: `name` tells it apart from the others, and `isOn` shows a tick. */
export type MenuChoice = { name: string; words: string; isOn: boolean; choose: () => void };

/** Rows of a choice menu under one heading, or none. With `isOneOf` only one is on at a time; without it each is a switch. */
export type MenuChoiceGroup = {
  heading?: string;
  isOneOf: boolean;
  choices: readonly MenuChoice[];
};

/** What a choice menu shows: its icon button, named by `label`, and the groups in its menu. */
export type ChoiceMenuProps = {
  label: string;
  icon: IconName;
  groups: readonly MenuChoiceGroup[];
};

type OpenMenuProps = Omit<ChoiceMenuProps, 'icon'> & {
  id: string;
  button: RefObject<HTMLButtonElement | null>;
  close: () => void;
  closeAndFocusButton: () => void;
};

const ROWS = '[role="menuitemradio"], [role="menuitemcheckbox"]';

function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(ROWS)];
  const index = rows.findIndex((row) => row === document.activeElement);
  const next = choiceAfterKey(event.key, index, rows.length);
  if (next === undefined) return;
  event.preventDefault();
  rows[next]?.focus();
}

function ChoiceRow(props: {
  choice: MenuChoice;
  isOneOf: boolean;
  closeAndFocusButton: () => void;
}) {
  const { choice } = props;
  return (
    <button
      type="button"
      role={props.isOneOf ? 'menuitemradio' : 'menuitemcheckbox'}
      aria-checked={choice.isOn}
      tabIndex={-1}
      className="rbs-dropdown-option"
      onClick={() => {
        props.closeAndFocusButton();
        choice.choose();
      }}
    >
      <span className="rbs-dropdown-words">{choice.words}</span>
      {choice.isOn && <Icon name="check" />}
    </button>
  );
}

function ChoiceGroup(props: { group: MenuChoiceGroup; closeAndFocusButton: () => void }) {
  const { heading, isOneOf, choices } = props.group;
  const headingId = useId();
  return (
    <div
      role="group"
      className="rbs-menu-group"
      aria-labelledby={heading === undefined ? undefined : headingId}
    >
      {heading !== undefined && (
        <div id={headingId} role="presentation" className="rbs-dropdown-heading">
          {heading}
        </div>
      )}
      {choices.map((choice) => (
        <ChoiceRow
          key={choice.name}
          choice={choice}
          isOneOf={isOneOf}
          closeAndFocusButton={props.closeAndFocusButton}
        />
      ))}
    </div>
  );
}

function OpenMenu(props: OpenMenuProps): ReactNode {
  const { button, close, closeAndFocusButton } = props;
  const menu = useRef<HTMLDivElement>(null);
  // A phone shows the menu along the bottom of the screen, where a thumb reaches it.
  const [isSheet] = useState(() => button.current?.closest('[data-phone-view]') != null);
  const spot = useListSpot(menu, button.current);
  // The sheet stays where it is when its button moves, so only a menu beside its button closes.
  useCloseOnPageMove(menu, isSheet ? null : button.current, close);
  useEffect(() => {
    menu.current?.querySelector<HTMLButtonElement>(ROWS)?.focus();
  }, []);
  return (
    <div
      ref={menu}
      id={props.id}
      role="menu"
      aria-label={props.label}
      tabIndex={-1}
      className={isSheet ? 'rbs-dropdown-list is-sheet' : 'rbs-dropdown-list'}
      style={isSheet ? undefined : spot}
      onKeyDown={(event) => {
        // Escape closes the menu only; it must not also stop the program. Tab goes on from the button.
        if (event.key === 'Escape') event.preventDefault();
        if (event.key === 'Escape' || event.key === 'Tab') closeAndFocusButton();
        else moveFocus(event);
      }}
      onBlur={(event) => {
        closeWhenFocusLeaves(event, button.current, close);
      }}
    >
      {props.groups.map((group) => (
        <ChoiceGroup
          key={group.choices[0]?.name}
          group={group}
          closeAndFocusButton={closeAndFocusButton}
        />
      ))}
    </div>
  );
}

type MenuButtonProps = {
  id: string;
  label: string;
  icon: IconName;
  button: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  toggle: () => void;
};

function MenuButton({ id, label, icon, button, isOpen, toggle }: MenuButtonProps): ReactNode {
  return (
    <button
      ref={button}
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      data-tip={label}
      aria-haspopup="menu"
      aria-expanded={isOpen}
      aria-controls={isOpen ? id : undefined}
      onMouseDown={focusOnPress}
      onClick={toggle}
    >
      <Icon name={icon} />
    </button>
  );
}

/** An icon button for a small header that opens a menu of switches and choices, the ones that are on ticked. */
export function ChoiceMenu({ label, icon, groups }: ChoiceMenuProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => {
    setIsOpen(false);
  };
  const toggle = () => {
    setIsOpen(!isOpen);
  };
  const closeAndFocusButton = () => {
    close();
    button.current?.focus();
  };
  const shared = { id, label, button };
  return (
    <>
      <MenuButton {...shared} icon={icon} isOpen={isOpen} toggle={toggle} />
      {/* Drawn on the page itself, so the header's edges never cut the menu off. */}
      {isOpen &&
        createPortal(
          <OpenMenu
            {...shared}
            groups={groups}
            close={close}
            closeAndFocusButton={closeAndFocusButton}
          />,
          document.body,
        )}
    </>
  );
}
