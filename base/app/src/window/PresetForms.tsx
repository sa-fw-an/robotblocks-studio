import { useId, useState } from 'react';
import type { ReactNode, SyntheticEvent } from 'react';
import type { FindText } from '../find-text';
import { DialogBox, downloadFile } from '@rbs/plugin-api';
import { fileNameFor } from '../storage/project-files';
import { FileButton } from './FileButton';
import { fillWords } from './language-files';

/** What Settings › Blocks and tools needs to save and open teachers' presets. The join builds it, since a preset rebuilds the app. */
export type PresetActions = {
  /** The preset file's text for the plugins that are on now and the user's settings, named `name`. */
  save(name: string): string;
  /** Reads a preset file's text: its name, and a way to switch to it. Throws if it isn't a preset file. */
  open(text: string): { name: string; switchTo: () => void };
};

type PresetFormProps = { presets: PresetActions; findText: FindText };

/** Saves the plugins that are on now as a preset file to share with a class. */
export function SavePresetForm({ presets, findText }: PresetFormProps): ReactNode {
  const nameId = useId();
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  function save(event: SyntheticEvent): void {
    event.preventDefault();
    const fileName = fileNameFor(name, findText('window.presets.untitled'), 'json');
    downloadFile(fileName, new TextEncoder().encode(presets.save(name)), 'application/json');
    setStatus(fillWords(findText('window.presets.saved'), { name }));
  }
  return (
    <form className="rbs-preset-form" onSubmit={save}>
      <p>{findText('window.presets.saveIntro')}</p>
      <label htmlFor={nameId}>{findText('window.presets.nameLabel')}</label>
      <input
        id={nameId}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <button type="submit" disabled={name.trim() === ''}>
        {findText('window.presets.save')}
      </button>
      <p role="status">{status}</p>
    </form>
  );
}

type OpenPresetFormProps = PresetFormProps & { onSwitched: () => void };

type Found = { name: string; switchTo: () => void };

type SwitchDialogProps = { found: Found; findText: FindText; answer: (isYes: boolean) => void };

function SwitchDialog({ found, findText, answer }: SwitchDialogProps): ReactNode {
  return (
    <DialogBox
      role="alertdialog"
      title={findText('window.presets.switchTitle')}
      confirm={{
        words: findText('window.presets.switchYes'),
        press: () => {
          answer(true);
        },
      }}
      cancel={{
        words: findText('window.presets.switchNo'),
        press: () => {
          answer(false);
        },
      }}
    >
      <p>{fillWords(findText('window.presets.switchQuestion'), { name: found.name })}</p>
    </DialogBox>
  );
}

/** Opens a preset file, then asks before switching to it; the project stays open. */
export function OpenPresetForm({ presets, findText, onSwitched }: OpenPresetFormProps): ReactNode {
  const [found, setFound] = useState<Found | undefined>(undefined);
  const [problem, setProblem] = useState('');
  async function read(file: File): Promise<void> {
    setProblem('');
    try {
      setFound(presets.open(await file.text()));
    } catch {
      setProblem(findText('window.presets.notPreset'));
    }
  }
  return (
    <div className="rbs-preset-form">
      <FileButton
        label={findText('window.presets.fileLabel')}
        icon="upload"
        accept=".json,application/json"
        onFile={(file) => void read(file)}
      />
      <p role="alert">{problem}</p>
      {found !== undefined && (
        <SwitchDialog
          found={found}
          findText={findText}
          answer={(isYes) => {
            setFound(undefined);
            if (!isYes) return;
            found.switchTo();
            onSwitched();
          }}
        />
      )}
    </div>
  );
}
