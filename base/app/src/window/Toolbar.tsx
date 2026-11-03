import type { Registry } from '@rbs/kernel';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { ProjectSource } from '../project-source';
import { MoreButton } from './MoreButton';
import { listPieces } from './piece-order';
import type { PlacedPiece } from './piece-order';
import { SharedSpaceItems } from './PieceView';
import type { BuiltInItem, PieceParts } from './PieceView';
import { ProjectTitle, UndoRedo } from './ProjectBar';
import { RunControls } from './RunControls';
import type { RunEngine, RunSource } from './run-source';
import { usePiecesToMove } from './use-toolbar-fit';

// The base's round order numbers, so plugins can fit pieces between them (09 §3.2).
const TITLE_ORDER = 200;
const UNDO_REDO_ORDER = 300;
const HELP_ORDER = 850;
// After the plugin pieces at the end, like the tour's at 890, and just before Settings.
const MORE_ORDER = 895;
const SETTINGS_ORDER = 900;

/** What the toolbar needs: the run, the project, plugin pieces, the save state, and the help and settings buttons. */
export type ToolbarProps = {
  run: RunSource;
  engine: RunEngine;
  slowSeconds: number;
  project: ProjectSource;
  announcer: Announcer;
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  saveStatus: ReactNode;
  // The Help button, with the Help menu it opens (09 §11).
  helpButton: ReactNode;
  // The gear button, which opens the settings screen (09 §12).
  settingsButton: ReactNode;
};

function startItems({ project, saveStatus, parts }: ToolbarProps): BuiltInItem[] {
  const { findText } = parts;
  return [
    {
      order: TITLE_ORDER,
      name: 'title',
      view: <ProjectTitle project={project} saveStatus={saveStatus} findText={findText} />,
    },
    {
      order: UNDO_REDO_ORDER,
      name: 'undoRedo',
      view: <UndoRedo project={project} findText={findText} />,
    },
  ];
}

// A moved piece stays on the page, so what it opened stays open; More presses its hidden button (toolbar.css).
function pressPieceIn(header: HTMLElement | null) {
  return (fullName: string): void => {
    const item = header?.querySelector(`[data-rbs-target="${fullName}"]`);
    item?.querySelector<HTMLButtonElement>(':scope > button')?.click();
  };
}

// More shows only while some pieces don't fit (09 §3.2).
function endItems(props: ToolbarProps, moved: PlacedPiece[], header: HTMLElement | null) {
  const items: BuiltInItem[] = [
    { order: HELP_ORDER, name: 'help', view: props.helpButton },
    { order: SETTINGS_ORDER, name: 'settings', view: props.settingsButton },
  ];
  if (moved.length === 0) return items;
  const more = (
    <MoreButton findText={props.parts.findText} moved={moved} pressPiece={pressPieceIn(header)} />
  );
  return [...items, { order: MORE_ORDER, name: 'more', view: more }];
}

// The plugin pieces on each side, and the ones that moved into More, by name and in toolbar order.
function useToolbarPieces(registry: ToolbarProps['registry'], header: HTMLElement | null) {
  const pieces = {
    start: listPieces(registry, 'toolbar.start'),
    end: listPieces(registry, 'toolbar.end'),
  };
  const movedNames = usePiecesToMove(header, pieces);
  const moved = [...pieces.start, ...pieces.end].filter((placed) =>
    movedNames.includes(placed.fullName),
  );
  return { pieces, movedNames, moved };
}

/** The toolbar: `toolbar.start`, the base's `toolbar.run`, then `toolbar.end` (09 §3). */
export function Toolbar(props: ToolbarProps): ReactNode {
  const { parts } = props;
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const { pieces, movedNames, moved } = useToolbarPieces(props.registry, header);
  return (
    <header
      ref={setHeader}
      className="rbs-toolbar"
      data-rbs-target="toolbar"
      aria-label={parts.findText('window.spaces.toolbar')}
      data-space
      tabIndex={-1}
    >
      <div className="rbs-toolbar-start">
        <SharedSpaceItems
          builtIns={startItems(props)}
          pieces={pieces.start}
          parts={parts}
          moved={movedNames}
        />
      </div>
      <RunControls
        run={props.run}
        engine={props.engine}
        slowSeconds={props.slowSeconds}
        announcer={props.announcer}
        findText={parts.findText}
      />
      <div className="rbs-toolbar-end">
        <SharedSpaceItems
          builtIns={endItems(props, moved, header)}
          pieces={pieces.end}
          parts={parts}
          moved={movedNames}
        />
      </div>
    </header>
  );
}
