import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { NoteBooking, PreviewStep, SoundService } from '../../sound/services';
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
  // The blocks it asked the editor to show.
  shown: string[];
  played: Omit<NoteBooking, 'at'>[];
  saved: PlainValue[];
  kept: PlainValue[];
};

const findEnglish = makeFindWords({ 'mode-wheel': english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

function notInThisFake(): never {
  throw new Error('This tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ModeWheelRecord): ToolsService {
  return {
    listSetup: () => setup,
    addStackStep: (_project, blocks, label) => {
      record.written.push([...blocks]);
      return { label, source: 'tool', changes: [], focus: ['new1'] };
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

// Like the real preview, each step sounds at its own time, on page timers here.
function playInTime(
  record: ModeWheelRecord,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): () => void {
  let milliseconds = 0;
  const timers = steps.map((step, place) => {
    const timer = setTimeout(() => {
      record.played.push(...step.notes);
      showStep(place);
    }, milliseconds);
    milliseconds += step.seconds * 1000;
    return timer;
  });
  timers.push(
    setTimeout(() => {
      showStep(undefined);
    }, milliseconds),
  );
  return () => {
    for (const timer of timers) clearTimeout(timer);
    showStep(undefined);
  };
}

function startModeWheel(setup: FoundBlock[], record: ModeWheelRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const sound: Pick<SoundService, 'playNow' | 'playPreview'> = {
    playNow: (note) => record.played.push(note),
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record) }),
      makeServicePlugin('music', {
        'music.modes': MODES_SERVICE_STAND_IN,
        'music.tuning': TUNING_SERVICE_STAND_IN,
        'music.words': { modeWords: (mode: string) => mode.replaceAll('-', ' ') },
      }),
      makeServicePlugin('sound', { sound }),
    ],
    [info.name],
    base,
  );
}

/** Shows the Mode wheel with only its needs as stand-ins, opened from a tool block holding `setup`. */
export async function showModeWheel(
  setup: FoundBlock[] = [],
  saved?: PlainValue,
  kept?: PlainValue,
) {
  const record: ModeWheelRecord = {
    applied: [],
    shown: [],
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
