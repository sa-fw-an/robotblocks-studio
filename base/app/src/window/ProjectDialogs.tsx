import type { ReactNode } from 'react';
import { MyProjects } from '../storage/index';
import { ExamplesList } from './ExamplesList';
import type { ProjectActionsProps } from './project-actions';
import { WindowDialog } from './WindowDialog';

/** The dialogs the project menu opens: My projects (Open…) and Examples…. */
export type OpenDialog = 'myProjects' | 'examples' | undefined;

type ProjectDialogProps = ProjectActionsProps & { dialog: OpenDialog; close: () => void };

// Opening an example closes the dialog, on every layout.
function ExamplesDialog(props: ProjectDialogProps) {
  const { findText, close } = props;
  return (
    <WindowDialog
      className="rbs-examples"
      title={findText('window.examples.title')}
      closeLabel={findText('window.examples.close')}
      close={close}
    >
      <ExamplesList
        examples={props.examples}
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={close}
        mergeSpot={props.mergeSpot}
      />
    </WindowDialog>
  );
}

/** The dialog the project menu opened, if any. Escape or Close shuts it. */
export function ProjectDialog(props: ProjectDialogProps): ReactNode {
  const { findText, close } = props;
  if (props.dialog === 'examples') return <ExamplesDialog {...props} />;
  if (props.dialog === undefined) return null;
  return (
    <WindowDialog
      title={findText('storage.myProjects')}
      closeLabel={findText('window.project.close')}
      close={close}
    >
      <MyProjects
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={close}
        mergeSpot={props.mergeSpot}
        registry={props.exportParts.kernel.registry}
        openReport={props.openReport}
        notifications={props.notifications}
        userSettings={props.userSettings}
      />
    </WindowDialog>
  );
}
