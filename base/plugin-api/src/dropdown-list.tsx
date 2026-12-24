import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, MouseEvent, ReactNode, RefObject } from 'react';
import { DropdownOptions, optionId } from './dropdown-options';
import type { DropdownOption } from './dropdown-options';
import { placeList } from './dropdown-place';
import { useListKeys } from './use-list-keys';

type DropdownListProps = {
  listId: string;
  label: string;
  options: readonly DropdownOption[];
  value: string;
  button: RefObject<HTMLButtonElement | null>;
  choose: (value: string) => void;
  close: () => void;
  closeAndFocusButton: () => void;
};

/** Where the open list sits on the page, by its button. It gives the list the focus once it is placed. */
export function useListSpot(
  list: RefObject<HTMLDivElement | null>,
  button: HTMLButtonElement | null,
) {
  const [spot, setSpot] = useState<CSSProperties>({ top: 0, left: 0 });
  useLayoutEffect(() => {
    const listElement = list.current;
    if (listElement === null || button === null) return;
    const size = { width: listElement.offsetWidth, height: listElement.scrollHeight };
    const screen = { width: window.innerWidth, height: window.innerHeight };
    const isRightToLeft = getComputedStyle(button).direction === 'rtl';
    setSpot(placeList(button.getBoundingClientRect(), size, screen, isRightToLeft));
    listElement.focus();
  }, [list, button]);
  return spot;
}

function hasMoved(button: HTMLButtonElement | null, placedAt: DOMRect | undefined): boolean {
  const now = button?.getBoundingClientRect();
  return now?.top !== placedAt?.top || now?.left !== placedAt?.left;
}

// The browser sends a scroll event a frame late, so a scroll that ended just before the list opened is not counted.
/** Closes the open list when its button moves or the window changes size, as a fixed list would drift away from it. */
export function useCloseOnPageMove(
  list: RefObject<HTMLDivElement | null>,
  button: HTMLButtonElement | null,
  close: () => void,
): void {
  const [placedAt] = useState(() => button?.getBoundingClientRect());
  useEffect(() => {
    function closeIfButtonMoved(event: Event): void {
      if (event.target instanceof Node && list.current?.contains(event.target) === true) return;
      if (hasMoved(button, placedAt)) close();
    }
    window.addEventListener('scroll', closeIfButtonMoved, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', closeIfButtonMoved, true);
      window.removeEventListener('resize', close);
    };
  }, [list, button, placedAt, close]);
}

function useActiveIndex(listId: string, options: readonly DropdownOption[], value: string) {
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  useEffect(() => {
    document.getElementById(optionId(listId, activeIndex))?.scrollIntoView({ block: 'nearest' });
  }, [listId, activeIndex]);
  return [activeIndex, setActiveIndex] as const;
}

/** Gives a pressed list button the focus, which Safari doesn't. The open list would close, and the press open it again. */
export function focusOnPress(event: MouseEvent<HTMLButtonElement>): void {
  event.currentTarget.focus();
}

/** Focus that leaves for somewhere else, like a press on the page, closes the list. The button toggles it itself. */
export function closeWhenFocusLeaves(
  event: FocusEvent<HTMLDivElement>,
  button: HTMLButtonElement | null,
  close: () => void,
): void {
  const goingTo = event.relatedTarget;
  if (goingTo === button || event.currentTarget.contains(goingTo)) return;
  close();
}

/** The open list of a dropdown. Focus stays on the list; the highlighted option is its active descendant. */
export function DropdownList(props: DropdownListProps): ReactNode {
  const { listId, options, value, button, choose, closeAndFocusButton } = props;
  const list = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useActiveIndex(listId, options, value);
  // A phone shows the list along the bottom of the screen, where a thumb reaches it.
  const [isSheet] = useState(() => button.current?.closest('[data-phone-view]') != null);
  const spot = useListSpot(list, button.current);
  // The sheet stays where it is when its button moves, as while Settings is still sliding in.
  useCloseOnPageMove(list, isSheet ? null : button.current, props.close);
  const pressKey = useListKeys({
    options,
    activeIndex,
    setActiveIndex,
    choose,
    closeAndFocusButton,
  });
  return (
    <div
      ref={list}
      id={listId}
      role="listbox"
      aria-label={props.label}
      aria-activedescendant={optionId(listId, activeIndex)}
      tabIndex={-1}
      className={isSheet ? 'rbs-dropdown-list is-sheet' : 'rbs-dropdown-list'}
      style={isSheet ? undefined : spot}
      onKeyDown={pressKey}
      onBlur={(event) => {
        closeWhenFocusLeaves(event, button.current, props.close);
      }}
    >
      <DropdownOptions
        listId={listId}
        options={options}
        value={value}
        activeIndex={activeIndex}
        setActiveIndex={setActiveIndex}
        choose={choose}
      />
    </div>
  );
}
