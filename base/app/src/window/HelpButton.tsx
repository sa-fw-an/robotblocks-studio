import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { Menu } from '../menu';
import type { MenuItem } from '../menu';
import { isRightToLeft } from '../reading-direction';
import { ShortcutsDialog } from './ShortcutsDialog';

// The dialogs the Help menu opens (09 §11).
type HelpDialog = 'shortcuts' | undefined;

// The menu hangs from the button's bottom corner on the ending side, so it stays on screen at the toolbar's end.
function menuPoint(button: HTMLElement): Position {
  const box = button.getBoundingClientRect();
  return { x: isRightToLeft(button) ? box.left : box.right, y: box.bottom };
}

function listItems(findText: FindText, open: (dialog: HelpDialog) => void): MenuItem[] {
  return [
    {
      words: findText('window.help.shortcuts'),
      icon: 'keyboard',
      act: () => {
        open('shortcuts');
      },
    },
  ];
}

/** The toolbar's Help button and the Help menu it opens: Keyboard shortcuts (09 §3.2, §7, §11). */
export function HelpButton({ findText }: { findText: FindText }): ReactNode {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [menuAt, setMenuAt] = useState<Position>();
  const [dialog, setDialog] = useState<HelpDialog>();
  const label = findText('window.help.open');
  // The menu closes as its item opens a dialog, so focus comes back to the button by hand when the dialog closes.
  function closeDialog(): void {
    setDialog(undefined);
    button?.focus();
  }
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
        <Icon name="help" />
      </button>
      {menuAt !== undefined && (
        <Menu
          label={label}
          at={menuAt}
          items={listItems(findText, setDialog)}
          opener={button}
          close={() => {
            setMenuAt(undefined);
          }}
        />
      )}
      {dialog === 'shortcuts' && <ShortcutsDialog findText={findText} close={closeDialog} />}
    </>
  );
}
