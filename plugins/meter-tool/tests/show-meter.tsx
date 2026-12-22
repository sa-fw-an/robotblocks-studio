import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type {
  EditStep,
  NewBlock,
  PlainValue,
  PluginContents,
  Project,
  ToolWindow,
} from '@rbs/plugin-api';
import type { NoteBooking } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { MeterView } from '../meter-view';
import english from '../text/en.json' with { type: 'json' };

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  // The ids of the old blocks each write went over.
  writtenOver: string[][];
  played: Omit<NoteBooking, 'at'>[];
  kept: PlainValue[];
};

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

function notInThisFake(): never {
  throw new Error('The Meter tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ToolRecord, toUpdate: string[]): ToolsService {
  return {
    listSetup: () => setup,
    blocksToUpdate: () => toUpdate,
    writeAgainStep: (_project, { blocks, made, label }) => {
      record.written.push([...blocks]);
      record.writtenOver.push([...made]);
      return { step: { label, source: 'tool', changes: [], focus: [] }, made: ['new1'] };
    },
    stillMade: notInThisFake,
    addStackStep: notInThisFake,
    addStacksStep: notInThisFake,
    addActionStep: notInThisFake,
  };
}

function fakeWindow(record: ToolRecord, saved: PlainValue | undefined): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    savedWork: saved,
    saveWork: (value, step) => {
      record.kept.push(value);
      if (step !== undefined) record.applied.push(step);
    },
  };
}

function startTool(
  { setup = [], bpm = 90, blocks = {}, toUpdate = [] }: Shown,
  record: ToolRecord,
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => ({ ...PROJECT, blocks }),
  };
  const sound = { playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note) };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(setup, record, toUpdate));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tempo', { projectTempo: () => bpm });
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

/** Shows the Meter tool with only its needs as stand-ins, opened from a tool block holding `setup`, in a project at `bpm`. */
export async function showMeter(setup: FoundBlock[] = [], bpm = 90, saved?: PlainValue) {
  return showMeterIn({ setup, bpm, saved });
}

/** What the tool opens to: also the project's blocks, and the ids of those Make blocks should write over. */
type Shown = {
  setup?: FoundBlock[];
  bpm?: number;
  saved?: PlainValue | undefined;
  blocks?: Project['blocks'];
  toUpdate?: string[];
};

export async function showMeterIn(shown: Shown) {
  const record: ToolRecord = { applied: [], written: [], writtenOver: [], played: [], kept: [] };
  const kernel = await startTool(shown, record);
  const toolWindow = fakeWindow(record, shown.saved);
  render(<MeterView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  return record;
}
