import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { SHORTCUT_GROUPS } from './shortcut-list';
import type { ShortcutGroup } from './shortcut-list';
import { WindowDialog } from './WindowDialog';

// One table per group, so a screen reader says the keys and what they do together.
function ShortcutTable({ findText, group }: { findText: FindText; group: ShortcutGroup }) {
  return (
    <table className="rbs-shortcuts">
      <caption>{findText(`window.shortcuts.groups.${group.name}`)}</caption>
      <thead>
        <tr>
          <th scope="col">{findText('window.shortcuts.keys')}</th>
          <th scope="col">{findText('window.shortcuts.action')}</th>
        </tr>
      </thead>
      <tbody>
        {group.rows.map((row) => (
          <tr key={row}>
            <td>
              <kbd>{findText(`window.shortcuts.rows.${row}.keys`)}</kbd>
            </td>
            <td>{findText(`window.shortcuts.rows.${row}.action`)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Keyboard shortcuts: the app's one list of keys, in a dialog over the window (09 §7.1). */
export function ShortcutsDialog(props: { findText: FindText; close: () => void }): ReactNode {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.shortcuts.title')}
      closeLabel={findText('window.shortcuts.close')}
      close={props.close}
    >
      {SHORTCUT_GROUPS.map((group) => (
        <ShortcutTable key={group.name} findText={findText} group={group} />
      ))}
    </WindowDialog>
  );
}
