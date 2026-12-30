import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, useCloseOnBack } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { OpenPresetForm, SavePresetForm } from '../window/PresetForms';
import type { PresetActions } from '../window/PresetForms';
import { WindowDialog } from '../window/WindowDialog';

type PresetFilesProps = {
  presetFiles: PresetActions;
  findText: FindText;
  closeSettings: () => void;
};

type PresetDialogProps = PresetFilesProps & { isSaving: boolean; close: () => void };

// Switching to an opened preset closes the dialog and Settings, so the rebuilt app is in view.
function PresetDialog(props: PresetDialogProps): ReactNode {
  const { findText, presetFiles, isSaving } = props;
  useCloseOnBack(props.close);
  return (
    <WindowDialog
      title={findText(isSaving ? 'window.presets.saveTitle' : 'window.presets.openTitle')}
      closeLabel={findText('window.presets.close')}
      close={props.close}
    >
      {isSaving ? (
        <SavePresetForm presets={presetFiles} findText={findText} />
      ) : (
        <OpenPresetForm
          presets={presetFiles}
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

type PresetButtonProps = { icon: 'bookmark' | 'upload'; words: string; open: () => void };

function PresetButton({ icon, words, open }: PresetButtonProps): ReactNode {
  return (
    <button type="button" className="rbs-with-icon" onClick={open}>
      <Icon name={icon} />
      {words}
    </button>
  );
}

/** Save as preset and Open preset, under What you make: teachers save the plugins that are on, and students open the file. */
export function PresetFiles(props: PresetFilesProps): ReactNode {
  const { findText } = props;
  const [dialog, setDialog] = useState<'save' | 'open'>();
  return (
    <>
      <div className="rbs-plugin-tool-buttons rbs-preset-files">
        <PresetButton
          icon="bookmark"
          words={findText('window.presets.saveButton')}
          open={() => {
            setDialog('save');
          }}
        />
        <PresetButton
          icon="upload"
          words={findText('window.presets.openButton')}
          open={() => {
            setDialog('open');
          }}
        />
      </div>
      {dialog !== undefined && (
        <PresetDialog
          {...props}
          isSaving={dialog === 'save'}
          close={() => {
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}
