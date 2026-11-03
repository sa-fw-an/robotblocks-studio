import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { PartsTable } from './parts-table';
import { TunePicker } from './tune-picker';
import { useImport } from './use-import';
import type { Importer } from './use-import';

// More blocks than this make a project slow to show and edit, so the window warns first.
const MANY_BLOCKS = 3000;

type PartProps = { api: PluginApi; importer: Importer };

function fileEndings(importer: Importer): string[] {
  return importer.readers.flatMap((reader) => reader.extensions);
}

// A plain button opens the browser's file picker, so it looks like the tool's other buttons.
function ChooseFile({ api, importer }: PartProps): ReactNode {
  const picker = useRef<HTMLInputElement>(null);
  const label = api.text.find('chooseFile');
  return (
    <>
      <button type="button" onClick={() => picker.current?.click()}>
        {label}
      </button>
      <input
        ref={picker}
        type="file"
        accept={fileEndings(importer).join(',')}
        aria-label={label}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so picking the same file again still counts.
          event.target.value = '';
          if (file !== undefined) void importer.showFile(file);
        }}
      />
    </>
  );
}

// A reader's problem is in the reader plugin's words; the window's own words may name the file types.
function messageWords({ api, importer }: PartProps): string {
  const { key, reader } = importer.message;
  if (reader !== undefined) return reader.findText(key);
  return api.text.find(key).replace('{types}', fileEndings(importer).join(' '));
}

function chosenBlockCount(importer: Importer): number {
  return importer.parts
    .filter((part) => part.isChosen)
    .reduce((count, part) => count + part.blockCount, 0);
}

function ManyBlocksWarning({ api, importer }: PartProps): ReactNode {
  const count = chosenBlockCount(importer);
  if (count <= MANY_BLOCKS) return null;
  const words = api.text
    .find('manyBlocks')
    .replace('{count}', String(count))
    .replace('{limit}', String(MANY_BLOCKS));
  return <p className="rbs-tool-box">{words}</p>;
}

/** Import Music: choose a music file, choose which of its parts to add, and add them as Start stacks. */
export function ImportView(props: ToolProps): ReactNode {
  const { api } = props;
  const importer = useImport(props);
  const hasChosen = importer.parts.some((part) => part.isChosen);
  return (
    <div className="rbs-tool-stack">
      <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
        <ChooseFile api={api} importer={importer} />
        <button
          type="button"
          className="rbs-tool-main"
          disabled={!hasChosen}
          onClick={importer.add}
        >
          {api.text.find('addParts')}
        </button>
      </div>
      <p role="status" style={{ margin: 0 }}>
        {messageWords({ api, importer })}
      </p>
      <TunePicker api={api} importer={importer} />
      <ManyBlocksWarning api={api} importer={importer} />
      <PartsTable api={api} importer={importer} />
      <p style={{ margin: 0 }}>{api.text.find('howItReads')}</p>
    </div>
  );
}
