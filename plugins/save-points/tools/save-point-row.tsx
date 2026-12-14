import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SavePoint } from '../save-point';

/** A date and time in the page's language, like the My projects list shows. */
export function timeWords(when: Date): string {
  return when.toLocaleString(document.documentElement.lang || undefined);
}

type SavePointRowProps = {
  api: PluginApi;
  savePoint: SavePoint;
  restore: () => void;
  rename: () => void;
  remove: () => void;
};

// Each button names its save point too, so a screen reader can tell the rows' buttons apart.
function RowButton(props: { label: string; words: string; press: () => void }): ReactNode {
  return (
    <button type="button" aria-label={props.label} onClick={props.press}>
      {props.words}
    </button>
  );
}

/** One save point in the list: its name, when it was made, how many blocks it holds, and its buttons. */
export function SavePointRow({
  api,
  savePoint,
  restore,
  rename,
  remove,
}: SavePointRowProps): ReactNode {
  const { name, made, project } = savePoint;
  const find = (key: string) => api.text.find(key).replace('{name}', name);
  const blockCount = Object.keys(project.blocks).length;
  return (
    <li className="save-points-row">
      <div className="save-points-about">
        <strong>{name}</strong>
        <time dateTime={made}>{timeWords(new Date(made))}</time>
        <span>{api.text.find('blockCount').replace('{count}', String(blockCount))}</span>
      </div>
      <div className="rbs-tool-row">
        <RowButton label={find('restoreNamed')} words={find('restore')} press={restore} />
        <RowButton label={find('renameNamed')} words={find('rename')} press={rename} />
        <RowButton label={find('deleteNamed')} words={find('delete')} press={remove} />
      </div>
    </li>
  );
}
