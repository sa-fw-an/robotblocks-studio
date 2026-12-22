import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { MenuItem } from '../menu';
import { AboutDialog } from './AboutDialog';
import { MenuButton } from './MenuButton';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

// The dialogs the Help menu opens.
type HelpDialog = 'guide' | 'blockHelp' | 'shortcuts' | 'about' | undefined;

function listItems(props: HelpButtonProps, open: (dialog: HelpDialog) => void): MenuItem[] {
  const { findText } = props;
  const guide: MenuItem = {
    words: findText('window.help.guide'),
    icon: 'book',
    act: () => {
      open('guide');
    },
  };
  return [
    ...(props.guide === undefined ? [] : [guide]),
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
      icon: 'info',
      act: () => {
        open('about');
      },
    },
  ];
}

type HelpButtonProps = {
  findText: FindText;
  // The pages plugins add to the Guide. Undefined while there are none, and then the menu has no Guide.
  guide: ((showBlocks: () => void) => ReactNode) | undefined;
  // The editor's list of every block with its help, which Block help shows. It closes Block help with `showBlocks`.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // On a phone, an example taken out of the Guide or Block help needs the Blocks tab to land in.
  showBlocks: () => void;
  // Shown in About.
  appVersion: string;
  // The plugins' shortcuts, for Keyboard shortcuts.
  shortcuts: ReadonlyMap<string, ShortcutDefinition>;
};

function OpenDialog(props: HelpButtonProps & { dialog: HelpDialog; close: () => void }) {
  const { findText, close } = props;
  const makeWay = () => {
    close();
    props.showBlocks();
  };
  if (props.dialog === 'guide') {
    return (
      <WindowDialog
        title={findText('window.guide.title')}
        closeLabel={findText('window.guide.close')}
        close={close}
      >
        {props.guide?.(makeWay)}
      </WindowDialog>
    );
  }
  if (props.dialog === 'blockHelp') {
    return (
      <WindowDialog
        title={findText('window.blockHelp.title')}
        closeLabel={findText('window.blockHelp.close')}
        close={close}
      >
        {props.blockHelp(makeWay)}
      </WindowDialog>
    );
  }
  if (props.dialog === 'shortcuts') {
    return <ShortcutsDialog findText={findText} shortcuts={props.shortcuts} close={close} />;
  }
  if (props.dialog === 'about') {
    return <AboutDialog findText={findText} appVersion={props.appVersion} close={close} />;
  }
  return null;
}

/** The toolbar's Help button and the Help menu it opens: Guide, Block help, Keyboard shortcuts and About. */
export function HelpButton(props: HelpButtonProps): ReactNode {
  const { findText } = props;
  const [dialog, setDialog] = useState<HelpDialog>();
  // The menu gives Help the focus before an item opens its dialog, so the dialog gives it back to Help as it closes.
  return (
    <>
      <MenuButton
        icon="help"
        label={findText('window.help.open')}
        items={listItems(props, setDialog)}
      />
      <OpenDialog
        {...props}
        dialog={dialog}
        close={() => {
          setDialog(undefined);
        }}
      />
    </>
  );
}
