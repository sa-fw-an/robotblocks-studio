import { render } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Project, ToolWindow } from '@rbs/plugin-api';
import type { NoteBooking } from '../../sound/services';
import type { FoundBlock, NewBlock, ToolsService } from '../../tools/services';
import { ChordBuilderView } from '../chord-builder-view';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { KEY, PITCHES } from './music-stand-in';

/** What the tool did: the steps it applied, the blocks it wrote, what it played and kept, and its unsaved work. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  saved: PlainValue[];
  unsavedWork: boolean[];
};

// The project's tempo in the stand-in: 120 beats a minute, so a beat is half a second.
export const TEMPO = 120;

/** What the tool is opened with: the blocks inside its tool block, its bars, and what this browser kept. */
export type Opening = { setup?: FoundBlock[]; bars?: number; saved?: PlainValue };

// A plugin's tests may not import another plugin, so each need is a stand-in.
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

function projectWithToolBlock(bars: number): Project {
  return {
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
    blocks: { tool1: { name: 'chord-builder.chord-builder', slots: { bars } } },
  };
}

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
  const emptyStep = (label: string): EditStep => ({
    label,
    source: 'tool',
    changes: [],
    focus: [],
  });
  return {
    listSetup: () => setup,
    addStackStep: (_project, blocks, label) => {
      record.written.push([...blocks]);
      return emptyStep(label);
    },
    addStacksStep: (_project, _stacks, label) => emptyStep(label),
    addActionStep: (_project, _word, _blocks, label) => emptyStep(label),
  };
}

function fakeWindow(saved: PlainValue | undefined, record: ToolRecord): ToolWindow {
  return {
    openedFrom: 'tool1',
    mode: 'floating',
    saved,
    save: (value) => record.saved.push(value),
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
}

function startTool(opening: Opening, record: ToolRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => projectWithToolBlock(opening.bars ?? 4),
    apply: (step) => record.applied.push(step),
  };
  const sound = { playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note) };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(opening.setup ?? [], record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tempo', { projectTempo: () => TEMPO });
        api.services.provide('music.pitches', PITCHES);
        api.services.provide('music.key', KEY);
      }),
      standIn('sound', (api) => {
        api.services.provide('sound', sound);
      }),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

/** Shows the Chord builder with only its needs as stand-ins, opened from a tool block. */
export async function showChordBuilder(opening: Opening = {}) {
  const record: ToolRecord = { applied: [], written: [], played: [], saved: [], unsavedWork: [] };
  const kernel = await startTool(opening, record);
  render(
    <ChordBuilderView
      api={kernel.apiFor(info.name)}
      toolWindow={fakeWindow(opening.saved, record)}
    />,
  );
  return record;
}
