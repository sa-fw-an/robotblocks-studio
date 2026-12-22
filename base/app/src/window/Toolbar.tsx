import type { Registry } from '@rbs/kernel';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { ProjectSource } from '../project-source';
import { HomeButton } from '../start/HomeButton';
import { MoreButton } from './MoreButton';
import { listPieces } from './piece-order';
import type { PlacedPiece } from './piece-order';
import { SharedSpaceItems } from './PieceView';
import type { BuiltInItem, PieceParts } from './PieceView';
import { UndoRedo } from './ProjectBar';
import { RunControls } from './RunControls';
import type { RunEngine, RunSource } from './run-source';
import { buttonStateOf, usePieceButtons } from './use-piece-buttons';
import { usePiecesToMove } from './use-toolbar-fit';

// The base's round order numbers, so plugins can fit pieces between them.
const TITLE_ORDER = 200;
const UNDO_REDO_ORDER = 300;
const HELP_ORDER = 850;
// After the plugin pieces at the end, like the tour's at 890, and just before Settings.
const MORE_ORDER = 895;
const SETTINGS_ORDER = 900;

/** What the toolbar needs: the run, the project, plugin pieces, the project's title, and the help and settings buttons. */
export type ToolbarProps = {
  run: RunSource;
  engine: RunEngine;
  slowSeconds: number;
  project: ProjectSource;
  // Adds a block that starts on Play. Undefined when no plugin that is on has one.
  addStartBlock: (() => void) | undefined;
  announcer: Announcer;
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  // The project's title with its menu and save state, which the window draws.
  projectTitle: ReactNode;
  // The Help button, with the Help menu it opens.
  helpButton: ReactNode;
  // The gear button, which opens the settings screen.
  settingsButton: ReactNode;
  // The app's icon before the title opens Home.
  openHome: () => void;
};

// The Home button shares the title's item, so the toolbar's fitting measures them as one.
function startItems(props: ToolbarProps): BuiltInItem[] {
  const { project, parts } = props;
  const { findText } = parts;
  const title = (
    <span className="rbs-toolbar-brand">
      <HomeButton findText={findText} openHome={props.openHome} />
      {props.projectTitle}
    </span>
  );
  return [
    {
      order: TITLE_ORDER,
      name: 'title',
      view: title,
    },
    {
      order: UNDO_REDO_ORDER,
      name: 'undoRedo',
      view: <UndoRedo project={project} findText={findText} />,
    },
  ];
}

// More shows only while some pieces don't fit.
function endItems(props: ToolbarProps, moved: PlacedPiece[]) {
  const items: BuiltInItem[] = [
    { order: HELP_ORDER, name: 'help', view: props.helpButton },
    { order: SETTINGS_ORDER, name: 'settings', view: props.settingsButton },
  ];
  if (moved.length === 0) return items;
  const more = <MoreButton parts={props.parts} moved={moved} />;
  return [...items, { order: MORE_ORDER, name: 'more', view: more }];
}

// The plugin pieces, their button states, and the ones that moved into More, by name and in toolbar order.
// A greyed or hidden button never moves: More would have nothing to press.
function useToolbarPieces(props: ToolbarProps, header: HTMLElement | null) {
  const pieces = listPieces(props.registry, 'toolbar.end');
  const buttons = usePieceButtons(pieces, props.parts.kernel);
  const ready = pieces.filter((placed) => buttonStateOf(buttons, placed.fullName).kind === 'ready');
  const movedNames = usePiecesToMove(header, ready);
  const moved = ready.filter((placed) => movedNames.includes(placed.fullName));
  return { pieces, buttons, movedNames, moved };
}

/** The toolbar: the base's title and undo, the base's `toolbar.run`, then `toolbar.end`. */
export function Toolbar(props: ToolbarProps): ReactNode {
  const { parts } = props;
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const { pieces, buttons, movedNames, moved } = useToolbarPieces(props, header);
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
        <SharedSpaceItems builtIns={startItems(props)} pieces={[]} parts={parts} />
      </div>
      <RunControls
        run={props.run}
        engine={props.engine}
        project={props.project}
        addStartBlock={props.addStartBlock}
        slowSeconds={props.slowSeconds}
        announcer={props.announcer}
        findText={parts.findText}
      />
      <div className="rbs-toolbar-end">
        <SharedSpaceItems
          builtIns={endItems(props, moved)}
          pieces={pieces}
          parts={parts}
          moved={movedNames}
          buttons={buttons}
        />
      </div>
    </header>
  );
}
