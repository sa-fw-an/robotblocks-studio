import './project-menu.css';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Icon, IconButton, pluginIcon, pluginOfName, useEnterKeys } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { exportAndDownload } from '../export/export-download';
import { useCloseOnPressOutside } from '../press-outside';
import { findFilePickers } from '../storage/index';
import type { FileActions } from '../storage/index';
import { fillWords } from './language-files';
import type { ProjectActionsProps } from './project-actions';
import type { OpenDialog } from './ProjectDialogs';
import { inWordOrder } from './word-order';

/** What the project menu needs: the project actions' parts, the title, and the file actions it shares with the title. */
type ProjectMenuProps = {
  parts: ProjectActionsProps;
  title: string;
  files: FileActions;
  // The title button opens and closes the menu, so a press on it is not a press outside.
  opener: HTMLElement | null;
  openDialog: (dialog: OpenDialog) => void;
  // `isByKey` gives the focus back to the title.
  close: (isByKey: boolean) => void;
};

// `words` and `help` are text keys: the item's name and the one line under it.
type MenuEntry = { name: string; words: string; help: string; icon: IconName; act: () => void };

// The base's own entries find their words under `window.projectMenu`.
function baseEntry(name: string, icon: IconName, act: () => void): MenuEntry {
  const key = `window.projectMenu.${name}`;
  return { name, words: key, help: `${key}Help`, icon, act };
}

// Without file pickers every save is a new download, so Download a copy would do just what Download a file does.
function listSaveEntries(files: FileActions): MenuEntry[] {
  const save = baseEntry('save', 'download', () => {
    files.save('save');
  });
  if (findFilePickers() === undefined) return [save];
  const saveCopy = baseEntry('saveCopy', 'saveCopy', () => {
    files.save('saveAs');
  });
  return [save, saveCopy];
}

// A plugin's own items, like "Save points…". The menu has closed by now, so what the item opens takes the focus.
function listPluginEntries(parts: ProjectActionsProps): MenuEntry[] {
  const { kernel } = parts.exportParts;
  return [...kernel.registry.projectMenuItems].map(([fullName, item]) => ({
    name: fullName,
    words: item.label,
    help: item.help,
    icon: pluginIcon(item.icon),
    act: () => {
      item.act(kernel.apiFor(pluginOfName(fullName)));
    },
  }));
}

function listEntries({ parts, files, openDialog }: ProjectMenuProps): MenuEntry[] {
  return [
    ...listSaveEntries(files),
    baseEntry('open', 'open', () => {
      openDialog('myProjects');
    }),
    baseEntry('newProject', 'newFile', () => void parts.storage.newProject()),
    baseEntry('examples', 'examples', () => {
      openDialog('examples');
    }),
    ...listPluginEntries(parts),
  ];
}

// Each item closes the menu first, so the title has the focus back before what the item opens takes it.
function EntryButton({ entry, props }: { entry: MenuEntry; props: ProjectMenuProps }): ReactNode {
  const { findText } = props.parts;
  return (
    <button
      type="button"
      className="rbs-project-menu-item"
      onClick={() => {
        flushSync(() => {
          props.close(true);
        });
        entry.act();
      }}
    >
      <Icon name={entry.icon} />
      <span className="rbs-project-menu-words">
        <span className="rbs-project-menu-name">{findText(entry.words)}</span>
        <span className="rbs-project-menu-help">{findText(entry.help)}</span>
      </span>
    </button>
  );
}

function listExporters(parts: ProjectActionsProps) {
  const exporters = [...parts.exportParts.kernel.registry.exporters].map(
    ([exporter, definition]) => ({
      exporter,
      name: parts.findText(definition.label),
      extension: definition.extension,
    }),
  );
  return inWordOrder(exporters, (entry) => entry.name);
}

// Each file type closes the menu, then makes its file.
function ExportFiles({ props, listId }: { props: ProjectMenuProps; listId: string }): ReactNode {
  const { parts } = props;
  return (
    <ul id={listId} className="rbs-project-menu-exports">
      {listExporters(parts).map((entry) => (
        <li key={entry.exporter}>
          <button
            type="button"
            onClick={() => {
              props.close(true);
              void exportAndDownload(parts, entry.exporter, entry.name);
            }}
          >
            <span className="rbs-project-menu-name">{entry.name}</span>
            <span className="rbs-project-menu-help">
              {fillWords(parts.findText('window.projectMenu.fileOf'), {
                extension: entry.extension,
              })}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// Export… opens a list of every file type the plugins can make, set in under it.
function ExportEntry(props: ProjectMenuProps): ReactNode {
  const { parts } = props;
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const find = (key: string) => parts.findText(`window.projectMenu.${key}`);
  return (
    <>
      <button
        type="button"
        className="rbs-project-menu-item"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <Icon name="export" />
        <span className="rbs-project-menu-words">
          <span className="rbs-project-menu-name">{find('export')}</span>
          <span className="rbs-project-menu-help">{find('exportHelp')}</span>
        </span>
        <Icon name="rollDown" />
      </button>
      {isOpen && <ExportFiles props={props} listId={listId} />}
    </>
  );
}

// The name box takes focus, all selected, so typing replaces the name; Enter renames.
function NameField({ title, parts, close }: ProjectMenuProps): ReactNode {
  const fieldId = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const enterKeys = useEnterKeys((event) => {
    const typed = event.currentTarget.value.trim();
    if (typed !== '' && typed !== title) {
      void parts.storage.renameProject(parts.storage.currentProject().id, typed);
    }
    close(true);
  });
  return (
    <div className="rbs-project-menu-name-field">
      <label htmlFor={fieldId}>{parts.findText('storage.projectName')}</label>
      <input
        ref={field}
        id={fieldId}
        defaultValue={title}
        placeholder={parts.findText('window.untitled')}
        enterKeyHint="done"
        {...enterKeys}
      />
    </div>
  );
}

function MenuHead(props: ProjectMenuProps): ReactNode {
  return (
    <div className="rbs-project-menu-head">
      <NameField {...props} />
      <IconButton
        icon="close"
        label={props.parts.findText('window.projectMenu.close')}
        onClick={() => {
          props.close(true);
        }}
      />
    </div>
  );
}

/** The menu that drops from the project title: the name box, Download a file, Download a copy,
 * Open…, New, Examples…, the plugins' items and Export…, each with one line of help. Escape and a press outside close it. */
export function ProjectMenu(props: ProjectMenuProps): ReactNode {
  const { parts, close } = props;
  const menu = useRef<HTMLDivElement>(null);
  useCloseOnPressOutside(
    menu,
    () => {
      close(false);
    },
    props.opener,
  );
  function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Escape closes the menu only; it must not also stop the program.
    event.preventDefault();
    close(true);
  }
  const label = parts.findText('window.projectMenu.label');
  return (
    <div
      ref={menu}
      className="rbs-project-menu"
      role="dialog"
      aria-label={label}
      onKeyDown={closeOnEscape}
    >
      <MenuHead {...props} />
      <div className="rbs-project-menu-list">
        {listEntries(props).map((entry) => (
          <EntryButton key={entry.name} entry={entry} props={props} />
        ))}
        {parts.exportParts.kernel.registry.exporters.size > 0 && <ExportEntry {...props} />}
      </div>
    </div>
  );
}
