import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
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
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(shown, record) }),
      makePlugin('music'),
      makeServicePlugin('sound', { sound }),
    ],
    [info.name],
    base,
  );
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
