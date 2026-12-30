import './project-menu.css';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Icon, IconButton, useEnterKeys } from '@rbs/plugin-api';
import { exportAndDownload } from '../export/export-download';
import { useCloseOnPressOutside } from '../press-outside';
import type { FileActions } from '../storage/index';
import { fillWords } from './language-files';
import type { ProjectActionsProps } from './project-actions';
import { listBaseEntries, usePluginEntries } from './project-menu-items';
import type { MenuEntry } from './project-menu-items';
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

// Each item closes the menu first, so the title has the focus back before what the item opens takes it.
// An item that is off stays in the tab order and says why in place of its help line.
function EntryButton({ entry, props }: { entry: MenuEntry; props: ProjectMenuProps }): ReactNode {
  const { findText } = props.parts;
  return (
    <button
      type="button"
      className="rbs-project-menu-item"
      aria-disabled={entry.whyOff !== undefined}
      onClick={() => {
        if (entry.whyOff !== undefined) return;
        flushSync(() => {
          props.close(true);
        });
        entry.act();
      }}
    >
      <Icon name={entry.icon} />
      <span className="rbs-project-menu-words">
        <span className="rbs-project-menu-name">{findText(entry.words)}</span>
        <span className="rbs-project-menu-help">{entry.whyOff ?? findText(entry.help)}</span>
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

type NameFieldProps = ProjectMenuProps & {
  field: RefObject<HTMLInputElement | null>;
  keepName: () => void;
};

// The name box takes focus, all selected, so typing replaces the name. Leaving the box keeps the name.
function NameField({ title, parts, close, field, keepName }: NameFieldProps): ReactNode {
  const fieldId = useId();
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, [field]);
  const enterKeys = useEnterKeys(() => {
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
        onBlur={keepName}
        {...enterKeys}
      />
    </div>
  );
}

function MenuHead(props: NameFieldProps): ReactNode {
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

function useNameBox({ parts, title }: ProjectMenuProps) {
  const field = useRef<HTMLInputElement>(null);
  return {
    field,
    keepName: () => {
      const open = parts.storage.currentProject();
      const typed = field.current?.value.trim() ?? '';
      if (typed !== '' && typed !== open.title) void parts.storage.renameProject(open.id, typed);
    },
    dropName: () => {
      if (field.current !== null) field.current.value = title;
    },
  };
}

/** The menu that drops from the project title: the name box, then Download a file to Export… with the plugins' items, each
 * with one line of help. Escape and a press outside close it, and only Escape drops a name just typed. */
export function ProjectMenu(props: ProjectMenuProps): ReactNode {
  const { parts } = props;
  const menu = useRef<HTMLDivElement>(null);
  const { field, keepName, dropName } = useNameBox(props);
  // Before the menu goes, as the box goes with it, and before a chosen item uses the name.
  function close(isByKey: boolean): void {
    keepName();
    props.close(isByKey);
  }
  const menuProps = { ...props, close };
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
    // Closing takes the focus from the box, which would keep the name.
    dropName();
    close(true);
  }
  const label = parts.findText('window.projectMenu.label');
  const entries = [...listBaseEntries(menuProps), ...usePluginEntries(parts)];
  return (
    <div
      ref={menu}
      className="rbs-project-menu"
      role="dialog"
      aria-label={label}
      onKeyDown={closeOnEscape}
    >
      <MenuHead {...menuProps} field={field} keepName={keepName} />
      <div className="rbs-project-menu-list">
        {entries.map((entry) => (
          <EntryButton key={entry.name} entry={entry} props={menuProps} />
        ))}
        {parts.exportParts.kernel.registry.exporters.size > 0 && <ExportEntry {...menuProps} />}
      </div>
    </div>
  );
}
