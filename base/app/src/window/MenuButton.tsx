import { useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName, Position } from '@rbs/plugin-api';
import { Menu } from '../menu';
import type { MenuItem } from '../menu';
import { isRightToLeft } from '../reading-direction';

// The menu hangs from the button's bottom corner on the ending side, so it stays on screen at the toolbar's end.
function menuPoint(button: HTMLElement): Position {
  const box = button.getBoundingClientRect();
  return { x: isRightToLeft(button) ? box.left : box.right, y: box.bottom };
}

type MenuButtonProps = {
  icon: IconName;
  label: string;
  items: MenuItem[];
  // For a parent that gives focus back to the button by hand, like Help after a dialog closes.
  buttonRef?: RefObject<HTMLButtonElement | null>;
};

/** A toolbar icon button, like Help or More, and the menu it opens and closes (09 §7). */
export function MenuButton({ icon, label, items, buttonRef }: MenuButtonProps): ReactNode {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [menuAt, setMenuAt] = useState<Position>();
  return (
    <>
      <button
        ref={(element) => {
          setButton(element);
          if (buttonRef !== undefined) buttonRef.current = element;
        }}
        type="button"
        className="rbs-icon-button"
        aria-label={label}
        data-tip={label}
        aria-haspopup="menu"
        aria-expanded={menuAt !== undefined}
        onClick={(event) => {
          setMenuAt(menuAt === undefined ? menuPoint(event.currentTarget) : undefined);
        }}
      >
        <Icon name={icon} />
      </button>
      {menuAt !== undefined && (
        <Menu
          label={label}
          at={menuAt}
          items={items}
          opener={button}
          close={() => {
            setMenuAt(undefined);
          }}
        />
      )}
    </>
  );
}
