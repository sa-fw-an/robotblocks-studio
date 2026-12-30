import { useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
};

/** A toolbar button, like Help or More, and the menu it opens and closes. */
export function MenuButton({ icon, label, items }: MenuButtonProps): ReactNode {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [menuAt, setMenuAt] = useState<Position>();
  return (
    <>
      <button
        ref={setButton}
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
        <span className="rbs-button-words">{label}</span>
      </button>
      {/* Drawn on the page itself, so a dialog that holds the button never moves the menu or cuts it off. */}
      {menuAt !== undefined &&
        createPortal(
          <Menu
            label={label}
            at={menuAt}
            items={items}
            opener={button}
            close={() => {
              setMenuAt(undefined);
            }}
          />,
          document.body,
        )}
    </>
  );
}
