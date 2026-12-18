import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { ShortcutDefinition } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { listUsableShortcuts } from './plugin-shortcuts';
import { SHORTCUT_GROUPS, splitKeys } from './shortcut-list';
import type { ShortcutGroup } from './shortcut-list';
import { WindowDialog } from './WindowDialog';

// One small chip per key, with a "+" drawn between the keys pressed together (dialogs.css).
function KeyChips({ keys }: { keys: string }): ReactNode {
  return (
    <span className="rbs-key-combos">
      {splitKeys(keys).map((combo) => (
        <span key={combo.join('+')} className="rbs-key-combo">
          {combo.map((name, index) => (
            <Fragment key={name}>
              {index > 0 && <span className="rbs-key-plus" />}
              <kbd>{name}</kbd>
            </Fragment>
          ))}
        </span>
      ))}
    </span>
  );
}

// A row's words: a full text key with `keys` and `action` under it.
type TableProps = { findText: FindText; caption: string; rows: readonly string[] };

// One table per group, so a screen reader says the keys and what they do together.
function ShortcutTable({ findText, caption, rows }: TableProps) {
  return (
    <table className="rbs-shortcuts">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{findText('window.shortcuts.keys')}</th>
          <th scope="col">{findText('window.shortcuts.action')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row}>
            <td>
              <KeyChips keys={findText(`${row}.keys`)} />
            </td>
            <td>{findText(`${row}.action`)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function baseRows(group: ShortcutGroup): string[] {
  return group.rows.map((row) => `window.shortcuts.rows.${row}`);
}

type ShortcutsDialogProps = {
  findText: FindText;
  // The plugins' shortcuts, listed after the base's own in a group of their own.
  shortcuts: ReadonlyMap<string, ShortcutDefinition>;
  close: () => void;
};

/** Keyboard shortcuts: the app's one list of keys, in a dialog over the window. */
export function ShortcutsDialog(props: ShortcutsDialogProps): ReactNode {
  const { findText } = props;
  const pluginRows = listUsableShortcuts(props.shortcuts).map((usable) => usable.shortcut.text);
  return (
    <WindowDialog
      title={findText('window.shortcuts.title')}
      closeLabel={findText('window.shortcuts.close')}
      close={props.close}
    >
      {SHORTCUT_GROUPS.map((group) => (
        <ShortcutTable
          key={group.name}
          findText={findText}
          caption={findText(`window.shortcuts.groups.${group.name}`)}
          rows={baseRows(group)}
        />
      ))}
      {pluginRows.length > 0 && (
        <ShortcutTable
          findText={findText}
          caption={findText('window.shortcuts.groups.plugins')}
          rows={pluginRows}
        />
      )}
    </WindowDialog>
  );
}
