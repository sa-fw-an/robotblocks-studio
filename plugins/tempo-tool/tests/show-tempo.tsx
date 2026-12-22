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
import { TempoView } from '../tempo-view';
import english from '../text/en.json' with { type: 'json' };

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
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
  throw new Error('The Tempo tool should not need this');
}

function fakeTools(shown: Shown, record: ToolRecord): ToolsService {
  return {
    listSetup: () => shown.setup ?? [],
    blocksToUpdate: () => Object.keys(shown.blocks ?? {}),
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

// Takes the tempos an edit step types, so the tool reads them back, as from a real project.
function typeTempos(blocks: Project['blocks'], step: EditStep): void {
  for (const change of step.changes) {
    if (change.kind !== 'setSlot' || change.after === undefined) continue;
    const block = blocks[change.id];
    if (block === undefined) continue;
    blocks[change.id] = { ...block, slots: { ...block.slots, [change.slot]: change.after } };
  }
}

function fakeWindow(record: ToolRecord, { saved, blocks = {} }: Shown): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    savedWork: saved,
    saveWork: (value, step) => {
      record.kept.push(value);
      if (step === undefined) return;
      record.applied.push(step);
      typeTempos(blocks, step);
    },
  };
}

function startTool(shown: Shown, record: ToolRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => ({ ...PROJECT, blocks: shown.blocks ?? {} }),
  };
  const sound = { playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note) };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(shown, record));
      }),
      standIn('music'),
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

/** What the tool opens to: the tool block's own blocks, its kept work, and the program's tempo blocks it may change. */
type Shown = {
  setup?: FoundBlock[];
  saved?: PlainValue | undefined;
  blocks?: Project['blocks'];
};

/** Shows the Tempo tool with only its needs as stand-ins. */
export async function showTempoIn(shown: Shown) {
  const record: ToolRecord = { applied: [], written: [], writtenOver: [], played: [], kept: [] };
  const kernel = await startTool(shown, record);
  render(<TempoView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record, shown)} />);
  return record;
}

/** Shows the Tempo tool opened from a tool block holding `setup`, in a program with no tempo blocks. */
export async function showTempo(setup: FoundBlock[] = [], saved?: PlainValue) {
  return showTempoIn({ setup, saved });
}
