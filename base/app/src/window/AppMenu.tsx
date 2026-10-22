import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import { Menu } from '../editor/menus';
import type { FindText } from '../find-text';
import { useFocusReturn } from '../focus-return';
import { downloadProject, MyProjects } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { IconButton } from './icons';

type AppMenuProps = {
  storage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // The Plugins and presets screen is the join's, since it rebuilds the app (03 §11.2).
  openPlugins: () => void;
};

// My Projects opens as a dialog over the window; Escape or Close shuts it (09 §5, §13.1).
function MyProjectsDialog(props: AppMenuProps & { close: () => void }) {
  const { findText, close } = props;
  const titleId = useId();
  useFocusReturn();
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape here closes the dialog only; it must not also stop the program (09 §7.1).
    event.preventDefault();
    close();
  }
  return (
    <div className="rbs-dialog" role="dialog" aria-labelledby={titleId} onKeyDown={closeOnEscape}>
      <div className="rbs-dialog-header">
        <h2 id={titleId}>{findText('storage.myProjects')}</h2>
        <IconButton icon="close" label={findText('window.menu.close')} onClick={close} />
      </div>
      <MyProjects
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={close}
      />
    </div>
  );
}

function listMenuItems(props: AppMenuProps, openMyProjects: () => void) {
  const { storage, findText } = props;
  return [
    { words: findText('window.menu.newProject'), act: () => void storage.newProject() },
    { words: findText('window.menu.myProjects'), act: openMyProjects },
    {
      words: findText('window.menu.saveToFile'),
      act: () => void downloadProject(storage, findText('storage.untitled')),
    },
    { words: findText('window.menu.plugins'), act: props.openPlugins },
  ];
}

/** The app menu: New project, My projects, Save to a file, and Plugins and presets (09 §5). It sits first in `toolbar.start`. */
export function AppMenu(props: AppMenuProps): ReactNode {
  const { findText } = props;
  const button = useRef<HTMLDivElement>(null);
  const [openAt, setOpenAt] = useState<{ x: number; y: number }>();
  const [isMyProjectsOpen, setIsMyProjectsOpen] = useState(false);
  const items = listMenuItems(props, () => {
    setIsMyProjectsOpen(true);
  });
  function open(): void {
    const rect = button.current?.getBoundingClientRect();
    setOpenAt({ x: rect?.left ?? 0, y: rect?.bottom ?? 0 });
  }
  return (
    <div ref={button}>
      <IconButton icon="menu" label={findText('window.menu.label')} onClick={open} />
      {openAt !== undefined && (
        <Menu
          label={findText('window.menu.label')}
          at={openAt}
          items={items}
          close={() => {
            setOpenAt(undefined);
          }}
        />
      )}
      {isMyProjectsOpen && (
        <MyProjectsDialog
          {...props}
          close={() => {
            setIsMyProjectsOpen(false);
          }}
        />
      )}
    </div>
  );
}
