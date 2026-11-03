import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { ProjectSource } from '../project-source';
import type { ProjectStorage } from '../storage/index';
import { listPieces } from './piece-order';
import { SharedSpaceItems } from './PieceView';
import type { BuiltInItem, PieceParts } from './PieceView';
import { ProjectTitle, UndoRedo } from './ProjectBar';
import { RunControls } from './RunControls';
import type { RunEngine, RunSource } from './run-source';

// The base's round order numbers, so plugins can fit pieces between them (09 §3.2).
const TITLE_ORDER = 200;
const UNDO_REDO_ORDER = 300;
const HELP_ORDER = 850;
const SETTINGS_ORDER = 900;

/** What the toolbar needs: the run, the project, plugin pieces, the save state, and the help and settings buttons. */
export type ToolbarProps = {
  run: RunSource;
  engine: RunEngine;
  slowSeconds: number;
  project: ProjectSource;
  // The title renames the project through storage, like My Projects (05 §11.2).
  projectStorage: Pick<ProjectStorage, 'renameProject'>;
  announcer: Announcer;
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  saveStatus: ReactNode;
  // The Help button, with the Help menu it opens (09 §11).
  helpButton: ReactNode;
  // The gear button, which opens the settings screen (09 §12).
  settingsButton: ReactNode;
};

function startItems({ project, projectStorage, saveStatus, parts }: ToolbarProps): BuiltInItem[] {
  const { findText } = parts;
  const title = (
    <ProjectTitle
      project={project}
      storage={projectStorage}
      saveStatus={saveStatus}
      findText={findText}
    />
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

function endItems({ helpButton, settingsButton }: ToolbarProps): BuiltInItem[] {
  return [
    { order: HELP_ORDER, name: 'help', view: helpButton },
    { order: SETTINGS_ORDER, name: 'settings', view: settingsButton },
  ];
}

/** The toolbar: `toolbar.start`, the base's `toolbar.run`, then `toolbar.end` (09 §3). */
export function Toolbar(props: ToolbarProps): ReactNode {
  const { parts, registry } = props;
  return (
    <header
      className="rbs-toolbar"
      data-rbs-target="toolbar"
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
