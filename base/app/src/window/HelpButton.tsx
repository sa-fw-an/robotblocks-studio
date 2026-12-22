import { useState } from 'react';
import type { ReactNode } from 'react';
import { pluginIcon } from '@rbs/plugin-api';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { MenuItem } from '../menu';
import { AboutDialog } from './AboutDialog';
import { MenuButton } from './MenuButton';
import type { PlacedPiece } from './piece-order';
import type { PieceParts } from './PieceView';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

// The dialogs the Help menu opens.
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

// A plugin's own help, like the tour, comes after the base's.
function pluginItems({ pieces, parts }: Pick<HelpButtonProps, 'pieces' | 'parts'>): MenuItem[] {
  return pieces.map(({ plugin, piece }) => ({
    words: parts.findText(piece.label),
    icon: pluginIcon(piece.icon),
    act: () => {
      piece.act?.(parts.kernel.apiFor(plugin));
    },
  }));
}

type HelpButtonProps = {
  findText: FindText;
  // The editor's list of every block with its help, which Block help shows. It closes Block help with `showBlocks`.
  blockHelp: (showBlocks: () => void) => ReactNode;
  // On a phone, an example taken out of Block help needs the Blocks tab to land in.
  showBlocks: () => void;
  // The plugins' own items, from the `help` space, and what their acts need.
  pieces: PlacedPiece[];
  parts: PieceParts;
  // Shown in About.
  appVersion: string;
  // The plugins' shortcuts, for Keyboard shortcuts.
  shortcuts: ReadonlyMap<string, ShortcutDefinition>;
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
  if (props.dialog === 'shortcuts') {
    return <ShortcutsDialog findText={findText} shortcuts={props.shortcuts} close={close} />;
  }
  if (props.dialog === 'about') {
    return <AboutDialog findText={findText} appVersion={props.appVersion} close={close} />;
  }
  return null;
}

/** The toolbar's Help button and the Help menu it opens: Block help, Keyboard shortcuts, About, then the plugins' own items. */
export function HelpButton(props: HelpButtonProps): ReactNode {
  const { findText } = props;
  const [dialog, setDialog] = useState<HelpDialog>();
  // The menu gives Help the focus before an item opens its dialog, so the dialog gives it back to Help as it closes.
  return (
    <>
      <MenuButton
        icon="help"
        label={findText('window.help.open')}
        items={[...listItems(findText, setDialog), ...pluginItems(props)]}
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
