import { useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { downloadFile } from '@rbs/plugin-api';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import { readModeFile, writeModeJson, writeModeScala } from './mode-files';
import type { ModeFile } from './mode-files';
import { centsOfSteps } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

type ShareParts = {
  api: PluginApi;
  // The mode's name for the files, like `dorian` or the name typed.
  name: string;
  mode: WheelMode;
  load: (file: ModeFile) => void;
};

function exportActions({ api, name, mode }: ShareParts): ToolAction[] {
  const scala: ToolAction = {
    name: 'exportScala',
    label: api.text.find('exportScala'),
    icon: 'download',
    act: () => {
      const fileName = `mode-${name}.scl`;
      const text = writeModeScala(fileName, name, mode.steps, centsOfSteps(api, mode));
      downloadFile(fileName, text, 'text/plain');
    },
  };
  const json: ToolAction = {
    name: 'exportJson',
    label: api.text.find('exportJson'),
    icon: 'download',
    act: () => {
      downloadFile(`mode-${name}.json`, writeModeJson(name, mode), 'application/json');
    },
  };
  return [scala, json];
}

type PickerProps = {
  picker: RefObject<HTMLInputElement | null>;
  label: string;
  read: (fileName: string, text: string) => void;
  refuse: () => void;
};

// Reads the file just picked, then clears the picker, so picking the same file again still counts.
function readPicked(
  input: HTMLInputElement,
  read: PickerProps['read'],
  refuse: PickerProps['refuse'],
): void {
  const file = input.files?.[0];
  input.value = '';
  if (file === undefined) return;
  file.text().then((text) => {
    read(file.name, text);
  }, refuse);
}

// The browser's file picker, hidden: the ⋯ menu's Import item opens it.
function ModePicker({ picker, label, read, refuse }: PickerProps): ReactNode {
  return (
    <input
      ref={picker}
      type="file"
      accept=".scl,.json"
      aria-label={label}
      hidden
      onChange={(event) => {
        readPicked(event.target, read, refuse);
      }}
    />
  );
}

/** Share the mode: export it as a .scl or .json file, or import one. Gives the ⋯ menu's actions, the hidden picker, and what went wrong. */
export function useModeShare(parts: ShareParts) {
  const { api, load } = parts;
  const [problem, setProblem] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const read = (fileName: string, text: string) => {
    const wheel = { tuning: parts.mode.tuning, cents: centsOfSteps(api, parts.mode) };
    const found = readModeFile(fileName, text, wheel);
    if ('problem' in found) {
      setProblem(api.text.find(`fileProblems.${found.problem}`));
      return;
    }
    setProblem('');
    load(found);
  };
  const importAction: ToolAction = {
    name: 'importMode',
    label: api.text.find('importMode'),
    icon: 'open',
    act: () => picker.current?.click(),
  };
  const pickerPart = (
    <ModePicker
      picker={picker}
      label={api.text.find('importMode')}
      read={read}
      refuse={() => {
        setProblem(api.text.find('fileProblems.unreadable'));
      }}
    />
  );
  return { items: [...exportActions(parts), importAction], picker: pickerPart, problem };
}
