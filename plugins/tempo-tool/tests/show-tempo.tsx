import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { BlockId, EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { SoundClockService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { TempoView } from '../tempo-view';
import english from '../text/en.json' with { type: 'json' };

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and the clicks it booked. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  writtenOver: string[][];
  // When each click sounds, in seconds.
  clicks: number[];
  kept: PlainValue[];
  shown: BlockId[];
  /** Sends `program.changed`, as the Program does after each edit step. */
  tellProjectChanged: () => void;
};

const findEnglish = makeFindWords({ [info.name]: english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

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
  base.tools.showBlock = (id) => record.shown.push(id);
  // The clicks booked and not cancelled, by the page's own clock.
  const now = () => performance.now() / 1000;
  const clock: Pick<SoundClockService, 'now' | 'book' | 'cancelBooked'> = {
    now,
    book: ({ notes }, at) => record.clicks.push(...notes.map(() => at)),
    cancelBooked: () => {
      record.clicks = record.clicks.filter((at) => at <= now());
    },
  };
  const sound = { load: () => Promise.resolve({ failed: [] }) };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(shown, record) }),
      makeServicePlugin('music', {
        'music.tempo': { projectTempo: () => shown.projectTempo ?? 90 },
      }),
      makeServicePlugin('sound', { sound, 'sound.clock': clock }),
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
  // The project's Tempo setting.
  projectTempo?: number;
};

/** Shows the Tempo tool with only its needs as stand-ins. */
export async function showTempoIn(shown: Shown) {
  const record: ToolRecord = {
    ...{ applied: [], written: [], writtenOver: [], clicks: [], kept: [], shown: [] },
    tellProjectChanged: () => {
      kernel.messages.send('program.changed', null);
    },
  };
  const kernel = await startTool(shown, record);
  render(<TempoView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record, shown)} />);
  return record;
}

/** Shows the Tempo tool opened from a tool block holding `setup`, in a program with no tempo blocks. */
export async function showTempo(setup: FoundBlock[] = [], saved?: PlainValue) {
  return showTempoIn({ setup, saved });
}
