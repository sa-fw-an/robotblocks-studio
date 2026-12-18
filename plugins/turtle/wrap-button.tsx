import { Icon, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { switchWrapStep } from './wrap-switch';
import { wrapAtEdgesSetting } from './settings';

/** The stage window's Wrap button: switches the project's wrap at the edges on or off, as one undoable step. */
export function WrapButton({ api }: PieceProps): ReactNode {
  // Undo, redo and Settings change the setting too, so the button follows every change to the project.
  useRedrawOnProjectChange(api);
  const isOn = api.settings.read(wrapAtEdgesSetting);
  const label = api.text.find('settings.wrapAtEdges.label');
  return (
    <button
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      aria-pressed={isOn}
      data-tip={label}
      onClick={() => {
        api.program.apply(switchWrapStep(api));
      }}
    >
      <Icon name="wrapEdges" />
    </button>
  );
}
