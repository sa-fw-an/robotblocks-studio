import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { makeFraction, PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Project, ToolWindow } from '@rbs/plugin-api';
import type { NewBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import type { ImportedPart, ImportSongService, SongsRead } from '../services';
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
function standIn(
  name: string,
  start?: PluginContents['start'],
  needs: string[] = [],
): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs }, load: () => Promise.resolve({ start }) };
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

/** A part of this many quarter notes of middle C, one after another. */
export function quarterNotes(name: string, count: number, isDrums = false): ImportedPart {
  const notes = Array.from({ length: count }, (_unused, index) => ({
    start: makeFraction(index, 4),
    length: makeFraction(1, 4),
    key: 60,
    ...(isDrums ? { drum: 'snare' } : {}),
  }));
  return { name, instrument: isDrums ? '' : 'sound.violin', isDrums, notes };
}

// A stand-in reader of `.fake` files: the file's text is a key of the `songs` it is handed, else a problem.
function fakeReader(record: ToolRecord, songs: Record<string, SongsRead>): PluginContents['start'] {
  return (api) => {
    api.services.get<ImportSongService>('import-song').addReader({
      extensions: ['.fake'],
      read: (bytes) => songs[new TextDecoder().decode(bytes)] ?? { problem: 'broken' },
      findText: (key) => `The fake reader says ${key}.`,
      announce: (key) => record.announced.push(`fake ${key}`),
    });
  };
}

function startTool(record: ToolRecord, songs: Record<string, SongsRead>) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = (key) => record.announced.push(key);
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const spellPitch = (semitones: number) => ({ name: 'do', octave: Math.floor(semitones / 12) });
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.key', { scaleNotes: () => [], spellPitch });
      }),
      standIn('sound', (api) => {
        api.services.provide('sound.names', { nameOf: (instrument: string) => instrument });
      }),
      standIn('drums'),
      standIn('logic'),
      standIn('fake-reader', fakeReader(record, songs), [info.name]),
    ],
    chosen: [info.name, 'fake-reader'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

/** Shows Import Music with its needs as stand-ins, and a reader of `.fake` files that gives these songs by the file's text. */
export async function showImport(songs: Record<string, SongsRead>) {
  const record: ToolRecord = { applied: [], added: [], announced: [], unsavedWork: [] };
  const kernel = await startTool(record, songs);
  render(<ImportView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  return record;
}

/** Picks a file of this name and text in the window's file picker, and waits for it to be read. */
export async function chooseFile(name: string, text: string): Promise<void> {
  const picker = screen.getByLabelText<HTMLInputElement>(english.chooseFile, { selector: 'input' });
  const file = new File([text], name);
  Object.defineProperty(picker, 'files', { value: [file], configurable: true });
  await act(async () => {
    fireEvent.change(picker);
    await file.arrayBuffer();
  });
}
