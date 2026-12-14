import './menu.css';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, RefObject } from 'react';
import type { Position } from '@rbs/plugin-api';
import { Icon, useContractOnClose, useFocusReturn } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { placeMenu } from './editor/menu-place';
import { growOrigin } from './popup-motion';
import { useCloseOnPressOutside } from './press-outside';
import { isRightToLeft } from './reading-direction';

/** One item of a menu: its words, its icon, and what picking it does. An item with `isTicked` can show a tick. */
export type MenuItem = { words: string; icon: IconName; act: () => void; isTicked?: boolean };

// An item that can be ticked is a menu checkbox, so a screen reader says whether it is on.
const ITEM_ROLES = '[role="menuitem"], [role="menuitemcheckbox"]';

function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(ITEM_ROLES)];
  const index = items.findIndex((item) => item === document.activeElement);
  const step = event.key === 'ArrowDown' ? 1 : -1;
  items[(index + step + items.length) % items.length]?.focus();
}

// Escape closes the menu only; it must not also stop the program.
function pressMenuKey(event: KeyboardEvent<HTMLDivElement>, close: () => void): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') moveFocus(event);
}

// Measured before the first paint, so the menu never shows off screen, and it grows from the point it opened at.
function useMenuSpot(list: RefObject<HTMLDivElement | null>, at: Position): CSSProperties {
  const [spot, setSpot] = useState<CSSProperties>({ left: at.x, top: at.y });
  useLayoutEffect(() => {
    const menu = list.current;
    if (menu === null) return;
    const size = { width: menu.offsetWidth, height: menu.offsetHeight };
    const windowSize = { width: window.innerWidth, height: window.innerHeight };
    const place = placeMenu(at, size, windowSize, isRightToLeft(menu));
    setSpot({ ...place, transformOrigin: growOrigin(at, { ...place, ...size }) });
  }, [list, at]);
  return spot;
}

type MenuProps = {
  label: string;
  at: Position;
  items: MenuItem[];
  close: () => void;
  // The button that opened the menu toggles it, so a press on it is not a press outside. A chosen item
  // gives it the focus back before acting, so what the item opens returns the focus there (WAI-ARIA menu button).
  opener?: HTMLElement | null;
};

/** A normal list with arrow-key focus at a point on the page; Escape or a press outside closes it. */
export function Menu(props: MenuProps) {
  const list = useRef<HTMLDivElement>(null);
  const spot = useMenuSpot(list, props.at);
  useContractOnClose(list);
  useFocusReturn();
  useEffect(() => {
    list.current?.querySelector<HTMLButtonElement>(ITEM_ROLES)?.focus();
  }, []);
  useCloseOnPressOutside(list, props.close, props.opener);
  return (
    <div
      ref={list}
      role="menu"
      aria-label={props.label}
      className="rbs-menu"
      style={spot}
      onKeyDown={(event) => {
        pressMenuKey(event, props.close);
      }}
    >
      {props.items.map((item) => (
        <button
          key={item.words}
          type="button"
          role={item.isTicked === undefined ? 'menuitem' : 'menuitemcheckbox'}
          aria-checked={item.isTicked}
          onClick={() => {
            props.opener?.focus();
            props.close();
            item.act();
          }}
        >
          <Icon name={item.icon} />
          {item.words}
          {item.isTicked === true && <Icon name="check" />}
        </button>
      ))}
    </div>
  );
}
