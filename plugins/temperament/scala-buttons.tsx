import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { downloadFile } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { readScala, writeScala } from './scala-file';
import type { ScalaProblem } from './scala-file';
import type { TemperamentStep } from './temperament-steps';

type ScalaButtonsProps = {
  api: PluginApi;
  // Music's name for the temperament shown, like `just`.
  name: string;
  steps: readonly TemperamentStep[];
  // Saves the ratios as the custom temperament, and says whether music took them.
  loadRatios: (ratios: readonly string[]) => boolean;
  showCustom: () => void;
};

function problemWords(api: PluginApi, { problem, params = {} }: ScalaProblem): string {
  let words = api.text.find(`scalaProblems.${problem}`);
  for (const [name, value] of Object.entries(params)) words = words.replace(`{${name}}`, value);
  return words;
}

type ScalaFileInputProps = { label: string; read: (text: string) => void; refuse: () => void };

// A plain button opens the browser's file picker, so it looks like the tool's other buttons.
function ScalaFileInput({ label, read, refuse }: ScalaFileInputProps): ReactNode {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => picker.current?.click()}>
        {label}
      </button>
      <input
        ref={picker}
        type="file"
        accept=".scl"
        aria-label={label}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so picking the same file again still counts.
          event.target.value = '';
          file?.text().then(read, refuse);
        }}
      />
    </>
  );
}

/** Load a .scl file into the custom temperament, or save the temperament shown as one (v3 `_importFile`, `_exportScl`). */
export function ScalaButtons({
  api,
  name,
  steps,
  loadRatios,
  showCustom,
}: ScalaButtonsProps): ReactNode {
  const [problem, setProblem] = useState<ScalaProblem | undefined>(undefined);
  const load = (text: string) => {
    const read = readScala(text);
    if ('problem' in read) {
      setProblem(read);
      return;
    }
    setProblem(undefined);
    if (loadRatios(read.ratios)) showCustom();
  };
  const save = () => {
    const fileName = `temperament-${name}.scl`;
    const text = writeScala(fileName, api.text.find(`temperaments.${name}`), steps);
    downloadFile(fileName, text, 'text/plain');
  };
  return (
    <>
      <div className="rbs-tool-row">
        <ScalaFileInput
          label={api.text.find('loadScala')}
          read={load}
          refuse={() => {
            setProblem({ problem: 'unreadable' });
          }}
        />
        <button type="button" onClick={save}>
          {api.text.find('saveScala')}
        </button>
      </div>
      {problem !== undefined && <p role="alert">{problemWords(api, problem)}</p>}
    </>
  );
}
