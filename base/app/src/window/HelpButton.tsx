import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { MenuItem } from '../menu';
import { AboutDialog } from './AboutDialog';
import { MenuButton } from './MenuButton';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

// The dialogs the Help menu opens (09 §11).
type HelpDialog = 'blockHelp' | 'shortcuts' | 'about' | undefined;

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

/** The toolbar's Help button and the Help menu it opens: Block help, Keyboard shortcuts and About (09 §3.2, §7, §11). */
export function HelpButton(props: HelpButtonProps): ReactNode {
  const { findText } = props;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<HelpDialog>();
  // The menu closes as its item opens a dialog, so focus comes back to the button by hand when the dialog closes.
  function closeDialog(): void {
    setDialog(undefined);
    buttonRef.current?.focus();
  }
  return (
    <>
      <MenuButton
        icon="help"
        label={findText('window.help.open')}
        items={listItems(findText, setDialog)}
        buttonRef={buttonRef}
      />
      <OpenDialog {...props} dialog={dialog} close={closeDialog} />
    </>
  );
}
