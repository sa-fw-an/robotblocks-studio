import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Project, ToolWindow } from '@rbs/plugin-api';
import type { ImportSongService } from '../../import-song/services';
import type { NewBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { ImportView } from '../tools/import-view';

/** What the tool did: the steps it applied, the stacks it asked the tools service to add, and what it said. */
export type ToolRecord = {
  applied: EditStep[];
  added: NewBlock[][][];
  announced: string[];
  unsavedWork: boolean[];
};

// A plugin's tests may not import another plugin, so each need is a stand-in (03 §13).
function standIn(name: string, start?: PluginContents['start']): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({ start }) };
}

function findEnglish(fullKey: string): string {
  let found: PlainValue = { [info.name]: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: 'Song',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

function fakeTools(record: ToolRecord): ToolsService {
  const step = (label: string): EditStep => ({ label, source: 'tool', changes: [], focus: [] });
  return {
    listSetup: () => [],
    addStackStep: (_project, _blocks, label) => step(label),
    addStacksStep: (_project, stacks, label) => {
      record.added.push(stacks.map((stack) => [...stack]));
      return step(label);
    },
    addActionStep: (_project, _word, _blocks, label) => step(label),
  };
}

// Each part's stack is a Start block named after its instrument, and is this many blocks.
function fakeSongWriter(blocksEachPart: number): ImportSongService {
  return {
    partStacks: (song) =>
      song.parts.map((part) => ({
        stacks: [{ name: 'logic.start', slots: { name: part.instrument } }],
        blockCount: blocksEachPart,
      })),
  };
}

function fakeWindow(record: ToolRecord): ToolWindow {
  return {
    openedFrom: undefined,
    mode: 'floating',
    saved: undefined,
    save: () => undefined,
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
}

function startTool(record: ToolRecord, blocksEachPart: number) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = (key) => record.announced.push(key);
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(record));
      }),
      standIn('import-song', (api) => {
        api.services.provide('import-song', fakeSongWriter(blocksEachPart));
      }),
      standIn('sound', (api) => {
        api.services.provide('sound.names', { nameOf: (instrument: string) => instrument });
      }),
      standIn('music'),
      standIn('drums'),
      standIn('logic'),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

/** Shows MIDI Import with its needs as stand-ins; each part's stack counts as this many blocks. */
export async function showImport(blocksEachPart = 10) {
  const record: ToolRecord = { applied: [], added: [], announced: [], unsavedWork: [] };
  const kernel = await startTool(record, blocksEachPart);
  render(<ImportView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  return record;
}

/** Picks a file with these bytes in the window's file picker, and waits for it to be read. */
export async function chooseFile(bytes: Uint8Array): Promise<void> {
  const picker = screen.getByLabelText<HTMLInputElement>(english.chooseFile, { selector: 'input' });
  const file = new File([Uint8Array.from(bytes)], 'song.mid', { type: 'audio/midi' });
  Object.defineProperty(picker, 'files', { value: [file], configurable: true });
  await act(async () => {
    fireEvent.change(picker);
    await file.arrayBuffer();
  });
}
