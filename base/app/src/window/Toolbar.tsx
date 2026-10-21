import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { ProjectSource } from '../project-source';
import { IconButton } from './icons';
import { listPieces } from './piece-order';
import { SharedSpaceItems } from './PieceView';
import type { BuiltInItem, PieceParts } from './PieceView';
import { ProjectTitle, UndoRedo } from './ProjectBar';
import { RunControls } from './RunControls';
import type { RunEngine, RunSource } from './run-source';

// The base's round order numbers, so plugins can fit pieces between them (09 §3.2).
const MENU_ORDER = 100;
const TITLE_ORDER = 200;
const UNDO_REDO_ORDER = 300;
const SETTINGS_ORDER = 900;

/** What the toolbar needs: the run, the project, storage, plugin pieces, and the app menu the join gives. */
export type ToolbarProps = {
  run: RunSource;
  engine: RunEngine;
  slowSeconds: number;
  project: ProjectSource;
  announcer: Announcer;
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  menu: ReactNode;
  saveStatus: ReactNode;
  openSettings: () => void;
};

function startItems({ menu, project, saveStatus, parts }: ToolbarProps): BuiltInItem[] {
  const { findText } = parts;
  return [
    { order: MENU_ORDER, name: 'menu', view: menu },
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

function endItems({ openSettings, parts }: ToolbarProps): BuiltInItem[] {
  const label = parts.findText('window.openSettings');
  return [
    {
      order: SETTINGS_ORDER,
      name: 'settings',
      view: <IconButton icon="settings" label={label} onClick={openSettings} />,
    },
  ];
}

/** The toolbar: `toolbar.start`, the base's `toolbar.run`, then `toolbar.end` (09 §3). */
export function Toolbar(props: ToolbarProps): ReactNode {
  const { parts, registry } = props;
  return (
    <header
      className="rbs-toolbar"
      aria-label={parts.findText('window.spaces.toolbar')}
      data-space
      tabIndex={-1}
    >
      <div className="rbs-toolbar-start">
        <SharedSpaceItems
          builtIns={startItems(props)}
          pieces={listPieces(registry, 'toolbar.start')}
          parts={parts}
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
          builtIns={endItems(props)}
          pieces={listPieces(registry, 'toolbar.end')}
          parts={parts}
        />
      </div>
    </header>
  );
}
