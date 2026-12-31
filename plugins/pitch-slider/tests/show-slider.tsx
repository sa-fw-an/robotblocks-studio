import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { NoteBooking, PreviewStep, SoundService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { SliderView } from '../slider-view';
import english from '../text/en.json' with { type: 'json' };

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  // The blocks it asked the editor to show.
  shown: string[];
  writtenOver: string[][];
  // What the held tone did, in order, like `start 440`.
  held: string[];
  played: Omit<NoteBooking, 'at'>[];
  kept: PlainValue[];
  hasUnsavedWork: boolean;
  // Someone else changed the tool's kept work.
  theyKeep: (work: PlainValue) => void;
};

// The project's tempo in the stand-in: 120 beats a minute, so a beat is half a second.
export const TEMPO = 120;

const findEnglish = makeFindWords({ [info.name]: english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

function notInThisFake(): never {
  throw new Error('This tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
  return {
    listSetup: () => setup,
    // The blocks written last are still there, so the next press writes over them.
    stillMade: () => (record.writtenOver.length === 0 ? [] : ['new1']),
    writeAgainStep: (_project, { blocks, made, label }) => {
      record.written.push([...blocks]);
      record.writtenOver.push([...made]);
      return { step: { label, source: 'tool', changes: [], focus: [] }, made: ['new1'] };
    },
    blocksToUpdate: notInThisFake,
    addStackStep: notInThisFake,
    addStacksStep: notInThisFake,
    addActionStep: (_project, { word, blocks }, label) => {
      record.written.push([
        { name: 'logic.action', slots: { name: word }, inside: { do: [...blocks] } },
      ]);
      return { label, source: 'tool', changes: [], focus: ['new1'] };
    },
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
    setUnsavedWork: (hasUnsavedWork) => {
      record.hasUnsavedWork = hasUnsavedWork;
    },
  };
}

// Each step sounds when its time comes, so a test sees which slider is sounding.
function playInTime(
  record: ToolRecord,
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

function startTool(setup: FoundBlock[], record: ToolRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = {
    ...base.program,
    read: () => PROJECT,
  };
  const sound: Pick<
    SoundService,
    'load' | 'playNow' | 'playPreview' | 'holdNow' | 'bendNow' | 'releaseNow'
  > = {
    load: () => Promise.resolve({ failed: [] }),
    holdNow: ({ hz }) => record.held.push(`start ${String(hz)}`),
    bendNow: (_channel, hz) => record.held.push(`bend ${String(hz)}`),
    releaseNow: () => record.held.push('end'),
    playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note),
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record) }),
      makeServicePlugin('music', {
        'music.tempo': { secondsOf: (quarters: number) => (quarters * 60) / TEMPO },
      }),
      makeServicePlugin('sound', { sound }),
      makePlugin('logic'),
    ],
    [info.name],
    base,
  );
}

/** Shows the Pitch Slider with only its needs as stand-ins, opened from a tool block holding `setup`. */
export async function showSlider(setup: FoundBlock[] = [], saved?: PlainValue) {
  const record: ToolRecord = {
    applied: [],
    shown: [],
    written: [],
    writtenOver: [],
    held: [],
    played: [],
    kept: [],
    hasUnsavedWork: false,
    theyKeep: (work) => {
      shown.rerender(view(work));
    },
  };
  const kernel = await startTool(setup, record);
  const view = (work: PlainValue | undefined) => (
    <SliderView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record, work)} />
  );
  const shown = render(view(saved));
  return record;
}
