import type { PointerEvent, ReactNode } from 'react';
import type { ToolWindowMode } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { blockColorVariables } from '../themes/theme';
import { Icon, IconButton, isIconName } from '@rbs/plugin-api';
import './tool-header.css';

/** What the header's buttons do to their window. */
export type HeaderActions = {
  minimize: () => void;
  toggleMaximized: () => void;
  toggleDocked: () => void;
  close: () => void;
};

type ToolHeaderProps = {
  titleId: string;
  title: string;
  // The full text key of the tool's one line under its title.
  description: string | undefined;
  icon: string | undefined;
  color: string | undefined;
  mode: ToolWindowMode;
  isMaximized: boolean;
  findText: FindText;
  actions: HeaderActions;
  // Only a floating window moves; the drag starts on the title bar, not on its buttons.
  startDrag: ((event: PointerEvent<HTMLElement>) => void) | undefined;
};

/** A tool's small tile: its icon on its colour, like a palette's tile, so it is easy to find again in the tray. */
export function ToolTile({ icon, color }: { icon: string | undefined; color: string | undefined }) {
  const colors = color === undefined ? undefined : blockColorVariables(color);
  const style =
    colors === undefined
      ? undefined
      : { background: `var(${colors.fill})`, borderColor: `var(${colors.stroke})` };
  return (
    <span className="rbs-tool-tile" data-colored={colors !== undefined || undefined} style={style}>
      <Icon name={isIconName(icon) ? icon : 'tool'} />
    </span>
  );
}

// Minimize and maximize belong to a floating window: a docked one already sits in the side panel, and a phone's
// sheet already fills the screen.
function FloatingButtons(props: ToolHeaderProps): ReactNode {
  const { findText, actions } = props;
  if (props.mode !== 'floating') return null;
  return (
    <>
      <IconButton
        icon="minimize"
        label={findText('window.tools.minimize')}
        onClick={actions.minimize}
      />
      <IconButton
        icon={props.isMaximized ? 'restore' : 'maximize'}
        label={findText(props.isMaximized ? 'window.tools.restore' : 'window.tools.maximize')}
        onClick={actions.toggleMaximized}
      />
    </>
  );
}

// A sheet can't dock: it already fills the phone.
function DockButton({ mode, findText, actions }: ToolHeaderProps): ReactNode {
  if (mode === 'sheet') return null;
  const isDocked = mode === 'docked';
  return (
    <IconButton
      icon={isDocked ? 'popOut' : 'dockIn'}
      label={findText(isDocked ? 'window.tools.undock' : 'window.tools.dock')}
      onClick={actions.toggleDocked}
    />
  );
}

/** A tool window's title bar: its tile, title and one line, which drag it, and its buttons. */
export function ToolHeader(props: ToolHeaderProps): ReactNode {
  const { findText, actions, startDrag } = props;
  return (
    <div
      className="rbs-tool-header"
      onPointerDown={(event) => {
        if (event.target instanceof Element && event.target.closest('button') !== null) return;
        startDrag?.(event);
      }}
    >
      <ToolTile icon={props.icon} color={props.color} />
      <div className="rbs-tool-names">
        <h2 id={props.titleId} className="rbs-tool-title">
          {props.title}
        </h2>
        {props.description !== undefined && (
          <p className="rbs-tool-line">{findText(props.description)}</p>
        )}
      </div>
      <div className="rbs-tool-buttons">
        <FloatingButtons {...props} />
        <DockButton {...props} />
        <IconButton icon="close" label={findText('window.tools.close')} onClick={actions.close} />
      </div>
    </div>
  );
}
