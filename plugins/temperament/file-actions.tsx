import { useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { downloadFile } from '@rbs/plugin-api';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import type { CustomTemperament } from '../music/services';
import { readScala, writeScala } from './scala-file';
import { readTemperamentJson, writeTemperamentJson } from './temperament-json';
import type { ScalaProblem } from './scala-file';
import { temperamentWords } from './temperament-names';
import type { ShownTemperament } from './temperament-steps';

type ScalaParts = {
  api: PluginApi;
  // Music's name for the temperament shown, like `just`.
  name: string;
  shown: ShownTemperament;
  // Saves the ratios and octave as the custom temperament, and says whether music took them.
  loadScala: (custom: CustomTemperament) => boolean;
  showCustom: () => void;
};

function problemWords(api: PluginApi, { problem, params = {} }: ScalaProblem): string {
  let words = api.text.find(`scalaProblems.${problem}`);
  for (const [name, value] of Object.entries(params)) words = words.replace(`{${name}}`, value);
  return words;
}

type PickerProps = {
  picker: RefObject<HTMLInputElement | null>;
  label: string;
  read: (fileName: string, text: string) => void;
  refuse: () => void;
};

// The browser's file picker, hidden: the ⋯ menu's Import item opens it.
function ScalaPicker({ picker, label, read, refuse }: PickerProps): ReactNode {
  return (
    <input
      ref={picker}
      type="file"
      accept=".scl,.json"
      aria-label={label}
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        // Cleared, so picking the same file again still counts.
        event.target.value = '';
        file?.text().then((text) => {
          read(file.name, text);
        }, refuse);
      }}
    />
  );
}

function saveAction(api: PluginApi, name: string, shown: ShownTemperament): ToolAction {
  return {
    name: 'saveScala',
    label: api.text.find('saveScala'),
    icon: 'download',
    act: () => {
      const fileName = `temperament-${name}.scl`;
      const words = temperamentWords(api, name);
      downloadFile(fileName, writeScala(fileName, words, shown), 'text/plain');
    },
  };
}

function saveJsonAction(api: PluginApi, name: string, shown: ShownTemperament): ToolAction {
  return {
    name: 'saveJson',
    label: api.text.find('saveJson'),
    icon: 'download',
    act: () => {
      const words = temperamentWords(api, name);
      downloadFile(
        `temperament-${name}.json`,
        writeTemperamentJson(words, shown),
        'application/json',
      );
    },
  };
}

// A .json file or a .scl file, by its name; nothing else is read.
function readTuningFile(fileName: string, text: string): CustomTemperament | ScalaProblem {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.json')) return readTemperamentJson(text);
  if (lower.endsWith('.scl')) return readScala(text);
  return { problem: 'wrongType' };
}

/** Load a .scl or .json file into the custom temperament, or save the temperament shown as one: two menu actions, the hidden picker, and what went wrong. */
export function useScalaActions({ api, name, shown, loadScala, showCustom }: ScalaParts) {
  const [problem, setProblem] = useState<ScalaProblem | undefined>(undefined);
  const picker = useRef<HTMLInputElement>(null);
  const read = (fileName: string, text: string) => {
    const found = readTuningFile(fileName, text);
    if ('problem' in found) {
      setProblem(found);
      return;
    }
    setProblem(undefined);
    if (loadScala(found)) showCustom();
  };
  const load: ToolAction = {
    name: 'importFile',
    label: api.text.find('importFile'),
    icon: 'open',
    act: () => picker.current?.click(),
  };
  const pickerPart = (
    <ScalaPicker
      picker={picker}
      label={api.text.find('importFile')}
      read={read}
      refuse={() => {
        setProblem({ problem: 'unreadable' });
      }}
    />
  );
  return {
    load,
    save: saveAction(api, name, shown),
    saveJson: saveJsonAction(api, name, shown),
    picker: pickerPart,
    problem: problem === undefined ? '' : problemWords(api, problem),
  };
}
