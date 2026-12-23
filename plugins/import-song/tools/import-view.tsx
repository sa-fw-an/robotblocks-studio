import { useRef } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { DropZone } from './drop-zone';
import { PartsTable } from './parts-table';
import { TunePicker } from './tune-picker';
import { useImport } from './use-import';
import type { Importer } from './use-import';
import './import-song.css';

// More blocks than this make a project slow to show and edit, so the window warns first.
const MANY_BLOCKS = 3000;

type PartProps = { api: PluginApi; importer: Importer };

function fileEndings(importer: Importer): string[] {
  return importer.readers.flatMap((reader) => reader.extensions);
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
  return <p className="import-warning">{words}</p>;
}

// The parts of the chosen song, or a place to drop a file while there are none.
function SongBody({ api, importer, choose }: PartProps & { choose: () => void }): ReactNode {
  if (importer.parts.length === 0) {
    const types = fileEndings(importer).join(' ');
    return (
      <DropZone
        api={api}
        types={types}
        choose={choose}
        drop={(file) => void importer.showFile(file)}
      />
    );
  }
  return (
    <>
      <ManyBlocksWarning api={api} importer={importer} />
      <PartsTable api={api} importer={importer} />
      <p className="import-hint">{api.text.find('howItReads')}</p>
    </>
  );
}

/** Import Music: choose a music file, choose which of its parts to add, and add them as Start stacks. */
export function ImportView(props: ToolProps): ReactNode {
  const { api } = props;
  const find = (key: string) => api.text.find(key);
  const importer = useImport(props);
  const picker = useRef<HTMLInputElement>(null);
  const choose = () => picker.current?.click();
  const hasChosen = importer.parts.some((part) => part.isChosen);
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{
          name: 'add',
          label: find('addParts'),
          icon: 'blocks',
          isDisabled: !hasChosen,
          act: importer.add,
        }}
        others={[{ name: 'choose', label: find('chooseFile'), icon: 'upload', act: choose }]}
      />
      <input
        ref={picker}
        type="file"
        accept={fileEndings(importer).join(',')}
        aria-label={find('chooseFile')}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so picking the same file again still counts.
          event.target.value = '';
          if (file !== undefined) void importer.showFile(file);
        }}
      />
      <div className="rbs-tool-recipe-body import-body">
        <TunePicker api={api} importer={importer} />
        <SongBody api={api} importer={importer} choose={choose} />
      </div>
      <ToolStatusLine words={messageWords({ api, importer })} />
    </div>
  );
}
