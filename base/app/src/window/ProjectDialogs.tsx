import type { ReactNode } from 'react';
import { ExportList } from '../export/ExportList';
import { MyProjects } from '../storage/index';
import { ToolsList } from '../tools/ToolsList';
import { ExamplesList } from './ExamplesList';
import { OpenPresetForm, SavePresetForm } from './PresetForms';
import type { ProjectActionsProps } from './ProjectActions';
import { ShortcutsDialog } from './ShortcutsDialog';
import { WindowDialog } from './WindowDialog';

/** The dialogs the project actions open over Settings. */
export type OpenDialog =
  | 'myProjects'
  | 'examples'
  | 'shortcuts'
  | 'export'
  | 'tools'
  | 'savePreset'
  | 'openPreset'
  | undefined;

type ProjectDialogProps = ProjectActionsProps & { dialog: OpenDialog; close: () => void };

// Opening an example closes the dialog and Settings too, on every layout.
function ExamplesDialog(props: ProjectDialogProps) {
  const { findText, close } = props;
  return (
    <WindowDialog
      title={findText('window.examples.title')}
      closeLabel={findText('window.examples.close')}
      close={close}
    >
      <ExamplesList
        examples={props.examples}
        storage={props.storage}
        findText={findText}
        announcer={props.announcer}
        onOpened={() => {
          close();
          props.closeSettings();
        }}
        mergeSpot={props.mergeSpot}
      />
    </WindowDialog>
  );
}

function ExportDialog(props: ProjectDialogProps) {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.export.title')}
      closeLabel={findText('window.export.close')}
      close={props.close}
    >
      <ExportList
        parts={props.exportParts}
        plugins={props.plugins}
        findText={findText}
        announcer={props.announcer}
      />
    </WindowDialog>
  );
}

// Opening a tool closes the list and Settings, so the tool window is in view.
function ToolsDialog(props: ProjectDialogProps) {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.toolsList.title')}
      closeLabel={findText('window.toolsList.close')}
      close={props.close}
    >
      <ToolsList
        registry={props.exportParts.kernel.registry}
        findText={findText}
        open={(tool) => {
          props.close();
          props.closeSettings();
          props.openTool(tool);
        }}
      />
    </WindowDialog>
  );
}

// Switching to an opened preset closes the dialog and Settings, so the rebuilt app is in view.
function PresetDialog(props: ProjectDialogProps) {
  const { findText, presets } = props;
  const isSaving = props.dialog === 'savePreset';
  return (
    <WindowDialog
      title={findText(isSaving ? 'window.presets.saveTitle' : 'window.presets.openTitle')}
      closeLabel={findText('window.presets.close')}
      close={props.close}
    >
      {isSaving ? (
        <SavePresetForm presets={presets} findText={findText} />
      ) : (
        <OpenPresetForm
          presets={presets}
          findText={findText}
          onSwitched={() => {
            props.close();
            props.closeSettings();
          }}
        />
      )}
    </WindowDialog>
  );
}

// Escape or Close shuts only the dialog, not Settings (09 §7.1).
/** The dialog a project action opened over Settings, if any. */
export function ProjectDialog(props: ProjectDialogProps): ReactNode {
  const { findText, close } = props;
  if (props.dialog === 'shortcuts') return <ShortcutsDialog findText={findText} close={close} />;
  if (props.dialog === 'examples') return <ExamplesDialog {...props} />;
  if (props.dialog === 'export') return <ExportDialog {...props} />;
  if (props.dialog === 'tools') return <ToolsDialog {...props} />;
  if (props.dialog === 'savePreset' || props.dialog === 'openPreset') {
    return <PresetDialog {...props} />;
  }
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
        onOpened={props.closeSettings}
        mergeSpot={props.mergeSpot}
        registry={props.exportParts.kernel.registry}
        openReport={props.openReport}
      />
    </WindowDialog>
  );
}
