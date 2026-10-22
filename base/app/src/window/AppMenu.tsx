import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import { Menu } from '../editor/menus';
import type { FindText } from '../find-text';
import { isRightToLeft, startEdge } from '../reading-direction';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { IconButton } from './icons';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

type AppMenuProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
};

// The dialogs the app menu opens over the window.
type OpenDialog = 'myProjects' | 'shortcuts' | undefined;

function listMenuItems(props: AppMenuProps, openDialog: (dialog: OpenDialog) => void) {
  const { storage, findText } = props;
  return [
    { words: findText('window.menu.newProject'), act: () => void storage.newProject() },
    {
      words: findText('window.menu.myProjects'),
      act: () => {
        openDialog('myProjects');
      },
    },
    {
      words: findText('window.menu.saveToFile'),
      act: () => void downloadProject(storage, findText('storage.untitled')),
    },
    { words: findText('window.menu.plugins'), act: props.openPlugins },
    {
      words: findText('window.menu.shortcuts'),
      act: () => {
        openDialog('shortcuts');
      },
    },
  ];
}

function AppMenuDialog(props: AppMenuProps & { dialog: OpenDialog; close: () => void }) {
  const { findText, close } = props;
  if (props.dialog === 'shortcuts') return <ShortcutsDialog findText={findText} close={close} />;
  if (props.dialog === undefined) return null;
  return (
    <WindowDialog
      title={findText('storage.myProjects')}
      closeLabel={findText('window.menu.close')}
      close={close}
    >
      <MyProjects
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={close}
      />
    </WindowDialog>
  );
}

/** The app menu: New project, My projects, Save to a file, Plugins and presets, and Keyboard shortcuts (09 §5, §7.1). It sits first in `toolbar.start`. */
export function AppMenu(props: AppMenuProps): ReactNode {
  const { findText } = props;
  const button = useRef<HTMLDivElement>(null);
  const [openAt, setOpenAt] = useState<{ x: number; y: number }>();
  const [dialog, setDialog] = useState<OpenDialog>();
  function open(): void {
    const element = button.current;
    if (element === null) return;
    const rect = element.getBoundingClientRect();
    setOpenAt({ x: startEdge(rect, isRightToLeft(element)), y: rect.bottom });
  }
  // The menu item that opened the dialog is gone by now, so focus goes back to the menu button (09 §13.1).
  function closeDialog(): void {
    setDialog(undefined);
    button.current?.querySelector('button')?.focus();
  }
  return (
    <div ref={button}>
      <IconButton icon="menu" label={findText('window.menu.label')} onClick={open} />
      {openAt !== undefined && (
        <Menu
          label={findText('window.menu.label')}
          at={openAt}
          items={listMenuItems(props, setDialog)}
          close={() => {
            setOpenAt(undefined);
          }}
        />
      )}
      <AppMenuDialog {...props} dialog={dialog} close={closeDialog} />
    </div>
  );
}
