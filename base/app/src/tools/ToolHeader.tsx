import type { PointerEvent, ReactNode } from 'react';
import type { ToolWindowMode } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { Icon, IconButton, isIconName } from '@rbs/plugin-api';

/** What the header's buttons do to their window (09 §6.2). */
export type HeaderActions = {
  toggleRolledUp: () => void;
  toggleMaximized: () => void;
  toggleDocked: () => void;
  close: () => void;
};

type ToolHeaderProps = {
  titleId: string;
  title: string;
  icon: string | undefined;
  mode: ToolWindowMode;
  isRolledUp: boolean;
  isMaximized: boolean;
  findText: FindText;
  actions: HeaderActions;
  // Only a floating window moves; the drag starts on the title bar, not on its buttons.
  startDrag: ((event: PointerEvent<HTMLElement>) => void) | undefined;
};

// Roll up and maximize belong to a floating window; a sheet can't dock, it already fills the phone.
function FloatingButtons(props: ToolHeaderProps): ReactNode {
  const { findText, actions } = props;
  if (props.mode !== 'floating') return null;
  return (
    <>
      <IconButton
        icon={props.isRolledUp ? 'rollDown' : 'rollUp'}
        label={findText(props.isRolledUp ? 'window.tools.rollDown' : 'window.tools.rollUp')}
        onClick={actions.toggleRolledUp}
      />
      <IconButton
        icon={props.isMaximized ? 'restore' : 'maximize'}
        label={findText(props.isMaximized ? 'window.tools.restore' : 'window.tools.maximize')}
        onClick={actions.toggleMaximized}
      />
    </>
  );
}

/** A tool window's title bar: its icon and title, which drag it, and its buttons (09 §6.2). */
export function ToolHeader(props: ToolHeaderProps): ReactNode {
  const { findText, actions, mode, startDrag } = props;
  return (
    <div
      className="rbs-tool-header"
      onPointerDown={(event) => {
        if (event.target instanceof Element && event.target.closest('button') !== null) return;
        startDrag?.(event);
      }}
    >
      <Icon name={isIconName(props.icon) ? props.icon : 'tool'} />
      <h2 id={props.titleId} className="rbs-tool-title">
        {props.title}
      </h2>
      <div className="rbs-tool-buttons">
        <FloatingButtons {...props} />
        {mode !== 'sheet' && (
          <IconButton
            icon={mode === 'docked' ? 'popOut' : 'dockIn'}
            label={findText(mode === 'docked' ? 'window.tools.undock' : 'window.tools.dock')}
            onClick={actions.toggleDocked}
          />
        )}
        <IconButton icon="close" label={findText('window.tools.close')} onClick={actions.close} />
      </div>
    </div>
  );
}
