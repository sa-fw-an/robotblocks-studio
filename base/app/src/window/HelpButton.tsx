import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { Position } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { Menu } from '../menu';
import type { MenuItem } from '../menu';
import { isRightToLeft } from '../reading-direction';
import { AboutDialog } from './AboutDialog';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

// The dialogs the Help menu opens (09 §11).
type HelpDialog = 'blockHelp' | 'shortcuts' | 'about' | undefined;

// The menu hangs from the button's bottom corner on the ending side, so it stays on screen at the toolbar's end.
function menuPoint(button: HTMLElement): Position {
  const box = button.getBoundingClientRect();
  return { x: isRightToLeft(button) ? box.left : box.right, y: box.bottom };
}

function listItems(findText: FindText, open: (dialog: HelpDialog) => void): MenuItem[] {
  return [
    {
      words: findText('window.help.blockHelp'),
      icon: 'blocks',
      act: () => {
        open('blockHelp');
      },
    },
    {
      words: findText('window.help.shortcuts'),
      icon: 'keyboard',
      act: () => {
        open('shortcuts');
      },
    },
    {
      words: findText('window.help.about'),
      icon: 'book',
      act: () => {
        open('about');
      },
    },
  ];
}

type HelpButtonProps = {
  findText: FindText;
  // The editor's list of every block with its help, which Block help shows. It closes Block help with `showBlocks`.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // On a phone, an example taken out of Block help needs the Blocks tab to land in (09 §4).
  showBlocks: () => void;
  // Shown in About.
  appVersion: string;
};

function OpenDialog(props: HelpButtonProps & { dialog: HelpDialog; close: () => void }) {
  const { findText, close } = props;
  if (props.dialog === 'blockHelp') {
    return (
      <WindowDialog
        title={findText('window.blockHelp.title')}
        closeLabel={findText('window.blockHelp.close')}
        close={close}
      >
        {props.blockHelp(() => {
          close();
          props.showBlocks();
        })}
      </WindowDialog>
    );
  }
  if (props.dialog === 'shortcuts') return <ShortcutsDialog findText={findText} close={close} />;
  if (props.dialog === 'about') {
    return <AboutDialog findText={findText} appVersion={props.appVersion} close={close} />;
  }
  return null;
}

type MenuButtonProps = {
  label: string;
  isOpen: boolean;
  setButton: (button: HTMLButtonElement | null) => void;
  toggle: (button: HTMLButtonElement) => void;
};

// An icon button, like Settings, that says it opens a menu and whether the menu is open.
function MenuButton({ label, isOpen, setButton, toggle }: MenuButtonProps) {
  return (
    <button
      ref={setButton}
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      data-tip={label}
      aria-haspopup="menu"
      aria-expanded={isOpen}
      onClick={(event) => {
        toggle(event.currentTarget);
      }}
    >
      <Icon name="help" />
    </button>
  );
}

/** The toolbar's Help button and the Help menu it opens: Block help, Keyboard shortcuts and About (09 §3.2, §7, §11). */
export function HelpButton(props: HelpButtonProps): ReactNode {
  const { findText } = props;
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
      <MenuButton
        label={label}
        isOpen={menuAt !== undefined}
        setButton={setButton}
        toggle={(pressed) => {
          setMenuAt(menuAt === undefined ? menuPoint(pressed) : undefined);
        }}
      />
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
      <OpenDialog {...props} dialog={dialog} close={closeDialog} />
    </>
  );
}
