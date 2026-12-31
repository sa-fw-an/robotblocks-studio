import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DropdownList, focusOnPress } from './dropdown-list';
import type { DropdownOption } from './dropdown-options';
import { Icon } from './icons';

/** What a dropdown shows: its name for screen readers, the choices, and which one is chosen. */
export type DropdownProps = {
  label: string;
  options: readonly DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  isDisabled?: boolean;
};

function useOpenList(value: string, onChange: (value: string) => void) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setIsOpen(false);
  };
  const closeAndFocusButton = () => {
    setIsOpen(false);
    button.current?.focus();
  };
  const choose = (picked: string) => {
    closeAndFocusButton();
    if (picked !== value) onChange(picked);
  };
  // Enter and Space press the button, which opens the list; the arrows open it too, like a select.
  const pressKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setIsOpen(true);
  };
  return { isOpen, setIsOpen, button, close, closeAndFocusButton, choose, pressKey };
}

type OpenList = ReturnType<typeof useOpenList>;

function DropdownButton(props: {
  id: string;
  label: string;
  words: string | undefined;
  opened: OpenList;
  isDisabled: boolean;
}) {
  const { id, opened } = props;
  return (
    <button
      ref={opened.button}
      type="button"
      className="rbs-dropdown"
      aria-haspopup="listbox"
      aria-expanded={opened.isOpen}
      aria-controls={opened.isOpen ? `${id}-list` : undefined}
      aria-labelledby={`${id}-label ${id}-value`}
      disabled={props.isDisabled}
      onMouseDown={focusOnPress}
      onClick={() => {
        opened.setIsOpen(!opened.isOpen);
      }}
      onKeyDown={opened.pressKey}
    >
      <span id={`${id}-label`} hidden>
        {props.label}
      </span>
      <span id={`${id}-value`} className="rbs-dropdown-value">
        {props.words}
      </span>
      <Icon name="chevron" />
    </button>
  );
}

/** A button showing the current choice that opens a list to pick another. Keys and screen readers work like a list box. */
export function Dropdown(props: DropdownProps): ReactNode {
  const { label, options, value, isDisabled = false } = props;
  const opened = useOpenList(value, props.onChange);
  const id = useId();
  const words = options.find((option) => option.value === value)?.label;
  return (
    <>
      <DropdownButton id={id} label={label} words={words} opened={opened} isDisabled={isDisabled} />
      {/* Drawn on the page itself, so a tool window's or dialog's edges never cut the list off. */}
      {opened.isOpen &&
        createPortal(
          <DropdownList
            listId={`${id}-list`}
            label={label}
            options={options}
            value={value}
            button={opened.button}
            choose={opened.choose}
            close={opened.close}
            closeAndFocusButton={opened.closeAndFocusButton}
          />,
          document.body,
        )}
    </>
  );
}
