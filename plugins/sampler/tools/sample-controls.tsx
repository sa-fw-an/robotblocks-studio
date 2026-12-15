import { useState } from 'react';
import type { ReactNode } from 'react';
import { useEnterKeys } from '@rbs/plugin-api';
import type { BlockId, PluginApi } from '@rbs/plugin-api';
import { NOTE_NAMES, OCTAVES } from '../center-pitch';
import type { Sample } from '../read-samples';
import { chooseFileStep, setSampleStep } from '../sampler-edits';

/** What each control gets: the sampler it edits and what its sample says now. */
export type ControlProps = { api: PluginApi; top: BlockId; sample: Sample };

function setSlot(props: ControlProps, slot: string, value: string | number): void {
  const { api, top } = props;
  api.program.apply(setSampleStep(api.program.read(), top, { slot, value }));
}

/** The sample's name, changed in the project once typing is done. */
export function NameField(props: ControlProps): ReactNode {
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const commit = (): void => {
    if (draft !== undefined && draft.trim() !== '' && draft !== props.sample.name) {
      setSlot(props, 'name', draft);
    }
    setDraft(undefined);
  };
  const enterKeys = useEnterKeys(commit);
  return (
    <label className="sampler-field">
      <span>{props.api.text.find('sample-instrument.slots.name')}</span>
      <input
        type="text"
        value={draft ?? props.sample.name}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={commit}
        {...enterKeys}
      />
    </label>
  );
}

// Keeps the file's bytes in this browser, then puts it in the project with one edit step.
async function addFile(props: ControlProps, file: File): Promise<void> {
  const { api, top } = props;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const asset = await api.assets.store({ name: file.name, type: file.type, bytes });
  api.program.apply(chooseFileStep(api.program.read(), top, asset));
}

/** The sound file: its name, and a button to upload another. */
export function FileField(props: ControlProps): ReactNode {
  const { api, sample } = props;
  const [isRefused, setIsRefused] = useState(false);
  return (
    <div className="sampler-file">
      <p>{sample.asset?.name ?? api.text.find('tool.noFile')}</p>
      <label className="sampler-upload">
        {api.text.find('tool.upload')}
        <input
          type="file"
          accept="audio/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file === undefined) return;
            setIsRefused(false);
            // The store refuses big or unusual files; the user is told and can pick another.
            addFile(props, file).catch(() => {
              setIsRefused(true);
            });
          }}
        />
      </label>
      {isRefused && <p role="alert">{api.text.find('tool.refused')}</p>}
    </div>
  );
}

/** The pitch the sound was recorded at: a note name and an octave. */
export function PitchFields(props: ControlProps): ReactNode {
  const { api, sample } = props;
  return (
    <div className="sampler-pitch">
      <label className="sampler-field">
        <span>{api.text.find('sample-instrument.slots.pitch')}</span>
        <select
          value={sample.pitch}
          onChange={(event) => {
            setSlot(props, 'pitch', event.target.value);
          }}
        >
          {NOTE_NAMES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="sampler-field">
        <span>{api.text.find('sample-instrument.slots.octave')}</span>
        <select
          value={sample.octave}
          onChange={(event) => {
            setSlot(props, 'octave', Number(event.target.value));
          }}
        >
          {OCTAVES.map((octave) => (
            <option key={octave} value={octave}>
              {octave}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
