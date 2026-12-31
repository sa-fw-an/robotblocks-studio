import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type {
  BlockId,
  EditStep,
  Fraction,
  NewBlock,
  PlainValue,
  Project,
  ToolWindow,
} from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { NoteBooking, PreviewStep, SoundService } from '../../sound/services';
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
  shown: BlockId[];
  /** Sends `program.changed`, as the Program does after each edit step. */
  tellProjectChanged: () => void;
};

const findEnglish = makeFindWords({ [info.name]: english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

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

const FOUR_FOUR = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };

// Sounds each step when its time comes, as the sound service's preview does, but the first at once.
function playInTime(
  record: ToolRecord,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
  nextSteps: () => readonly PreviewStep[],
): () => void {
  let lot = steps;
  let before = 0;
  let timer: ReturnType<typeof setTimeout>;
  const sound = (place: number) => {
    if (place === lot.length) {
      before += lot.length;
      lot = nextSteps();
      sound(0);
      return;
    }
    const step = lot[place];
    record.played.push(...(step?.notes ?? []));
    showStep(before + place);
    timer = setTimeout(sound, (step?.seconds ?? 0) * 1000, place + 1);
  };
  sound(0);
  return () => {
    clearTimeout(timer);
    showStep(undefined);
  };
}

function startTool(
  { setup = [], bpm = 90, meter = FOUR_FOUR, blocks = {}, toUpdate = [] }: Shown,
  record: ToolRecord,
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => ({ ...PROJECT, blocks }),
  };
  base.tools.showBlock = (id) => record.shown.push(id);
  const sound: Pick<SoundService, 'playPreview'> = {
    playPreview: (steps, showStep, nextSteps = () => []) =>
      playInTime(record, steps, showStep, nextSteps),
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record, toUpdate) }),
      makeServicePlugin('music', {
        'music.tempo': { secondsOf: (quarters: number) => (quarters * 60) / bpm },
        'music.settings': { startingMusic: () => ({ meter }) },
      }),
      makeServicePlugin('sound', { sound }),
    ],
    [info.name],
    base,
  );
}

/** Shows the Meter tool with only its needs as stand-ins, opened from a tool block holding `setup`, in a project at `bpm`. */
export async function showMeter(setup: FoundBlock[] = [], bpm = 90, saved?: PlainValue) {
  return showMeterIn({ setup, bpm, saved });
}

/** What the tool opens to: also the project's blocks, and the ids of those Make blocks should write over. */
type Shown = {
  setup?: FoundBlock[];
  bpm?: number;
  // The project's Meter setting.
  meter?: { beatsPerBar: number; beatValue: Fraction };
  saved?: PlainValue | undefined;
  blocks?: Project['blocks'];
  toUpdate?: string[];
};

export async function showMeterIn(shown: Shown) {
  const record: ToolRecord = {
    ...{ applied: [], written: [], writtenOver: [], played: [], kept: [], shown: [] },
    tellProjectChanged: () => {
      kernel.messages.send('program.changed', null);
    },
  };
  const kernel = await startTool(shown, record);
  const toolWindow = fakeWindow(record, shown.saved);
  render(<MeterView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  return record;
}
