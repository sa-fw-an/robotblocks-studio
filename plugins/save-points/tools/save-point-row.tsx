import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName, PluginApi } from '@rbs/plugin-api';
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

// Rename and Delete are used less, so they are quiet icons; the tip says the words.
type IconButtonProps = {
  label: string;
  tip: string;
  icon: IconName;
  className: string;
  press: () => void;
};

function RowIconButton({ label, tip, icon, className, press }: IconButtonProps): ReactNode {
  return (
    <button type="button" className={className} aria-label={label} data-tip={tip} onClick={press}>
      <Icon name={icon} />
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
  const { name, made, blockCount } = savePoint;
  const find = (key: string) => api.text.find(key).replace('{name}', () => name);
  return (
    <li className="save-points-row">
      <span className="save-points-dot" aria-hidden="true" />
      <div className="save-points-about">
        <strong>{name}</strong>
        <p className="save-points-when">
          <time dateTime={made}>{timeWords(new Date(made))}</time>
          <span>{api.text.find('blockCount').replace('{count}', String(blockCount))}</span>
        </p>
      </div>
      <div className="save-points-buttons">
        <RowButton label={find('restoreNamed')} words={find('restore')} press={restore} />
        <RowIconButton
          label={find('renameNamed')}
          tip={find('rename')}
          icon="pen"
          className="rbs-tool-quiet"
          press={rename}
        />
        <RowIconButton
          label={find('deleteNamed')}
          tip={find('delete')}
          icon="trash"
          className="rbs-tool-danger"
          press={remove}
        />
      </div>
    </li>
  );
}
