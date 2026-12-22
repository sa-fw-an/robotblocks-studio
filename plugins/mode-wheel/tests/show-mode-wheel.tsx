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
import { MODES_SERVICE_STAND_IN, TUNING_SERVICE_STAND_IN } from './modes-stand-in';
import { ModeWheelView } from '../mode-wheel-view';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

/** What the Mode wheel did: the steps it applied, the blocks it asked the tools service to write, and what it played. */
export type ModeWheelRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  saved: PlainValue[];
  kept: PlainValue[];
};

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, start?: PluginContents['start']): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({ start }) };
}

function findEnglish(fullKey: string): string {
  let found: PlainValue = { 'mode-wheel': english };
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
  throw new Error('This tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ModeWheelRecord): ToolsService {
  return {
    listSetup: () => setup,
    addStackStep: (_project, blocks, label) => {
      record.written.push([...blocks]);
      return { label, source: 'tool', changes: [], focus: [] };
    },
    writeAgainStep: notInThisFake,
    stillMade: notInThisFake,
    blocksToUpdate: notInThisFake,
    addStacksStep: (_project, _stacks, label) => ({
      label,
      source: 'tool',
      changes: [],
      focus: [],
    }),
    addActionStep: (_project, _action, label) => ({
      label,
      source: 'tool',
      changes: [],
      focus: [],
    }),
  };
}

function fakeWindow(
  { saved, kept }: { saved?: PlainValue; kept?: PlainValue },
  record: ModeWheelRecord,
): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    saved,
    save: (value) => record.saved.push(value),
    savedWork: kept,
    saveWork: (value) => record.kept.push(value),
  };
}

function startModeWheel(setup: FoundBlock[], record: ModeWheelRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const sound = { playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note) };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(setup, record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.modes', MODES_SERVICE_STAND_IN);
        api.services.provide('music.tuning', TUNING_SERVICE_STAND_IN);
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

/** Shows the Mode wheel with only its needs as stand-ins, opened from a tool block holding `setup`. */
export async function showModeWheel(
  setup: FoundBlock[] = [],
  saved?: PlainValue,
  kept?: PlainValue,
) {
  const record: ModeWheelRecord = {
    applied: [],
    written: [],
    played: [],
    saved: [],
    kept: [],
  };
  const kernel = await startModeWheel(setup, record);
  const api = kernel.apiFor('mode-wheel');
  render(<ModeWheelView api={api} toolWindow={fakeWindow({ saved, kept }, record)} />);
  return record;
}
