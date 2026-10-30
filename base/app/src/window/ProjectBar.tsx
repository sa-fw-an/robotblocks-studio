import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { IconButton } from '@rbs/plugin-api';
import { useProject } from './use-project';

type ProjectBarProps = { project: ProjectSource; findText: FindText };

/** The project title with its save state under it (09 §3.3). Saving owns the save state's words. */
export function ProjectTitle(props: ProjectBarProps & { saveStatus: ReactNode }): ReactNode {
  const { project, findText } = props;
  const { title } = useProject(project);
  const shownTitle = title === '' ? findText('window.untitled') : title;
  return (
    <div className="rbs-title">
      <span className="rbs-title-name" title={shownTitle}>
        {shownTitle}
      </span>
      <span className="rbs-title-save">{props.saveStatus}</span>
    </div>
  );
}

/** Undo and Redo: they walk the edit steps (05 §4.5). Each is greyed when there is nothing to walk. */
export function UndoRedo({ project, findText }: ProjectBarProps): ReactNode {
  // Each edit step makes a new project object, so reading it is enough to know when to draw again.
  useProject(project);
  return (
    <div className="rbs-undo-redo">
      <IconButton
        icon="undo"
        label={findText('window.undo')}
        isDisabled={!project.canUndo()}
        onClick={() => {
          project.undo();
        }}
      />
      <IconButton
        icon="redo"
        label={findText('window.redo')}
        isDisabled={!project.canRedo()}
        onClick={() => {
          project.redo();
        }}
      />
    </div>
  );
}
