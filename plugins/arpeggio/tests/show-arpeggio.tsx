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
import { ArpeggioView } from '../arpeggio-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played, and what its window kept. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  // The blocks it asked the editor to show.
  shown: string[];
  played: Omit<NoteBooking, 'at'>[];
  kept: PlainValue[];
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
    saveWork: (value) => record.kept.push(value),
  };
}

// Like the real preview, each step sounds at its own time and plays its notes now (`playNow`), on page timers here.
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

function fakeSound(record: ToolRecord): Pick<SoundService, 'playNow' | 'playPreview'> {
  return {
    playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note),
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
}

function startTool(setup: FoundBlock[], record: ToolRecord, columns: number) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = {
    ...base.program,
    read: () => ({
      ...PROJECT,
      blocks: { tool1: { name: 'arpeggio.arpeggio', slots: { columns } } },
    }),
    apply: (step) => record.applied.push(step),
  };
  const sound = fakeSound(record);
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record) }),
      makeServicePlugin('music', {
        'music.tempo': { secondsOf: (quarters: number) => (quarters * 60) / TEMPO },
        'music.pitches': PITCHES,
        'music.key': F_MAJOR_KEY,
      }),
      makeServicePlugin('sound', { sound }),
      makePlugin('logic'),
    ],
    [info.name],
    base,
  );
}

/** Shows the Arpeggio tool with only its needs as stand-ins, opened from a tool block with `columns` steps holding `setup`, with what its window kept before. */
export async function showArpeggio(setup: FoundBlock[] = [], columns = 4, saved?: PlainValue) {
  const record: ToolRecord = { applied: [], shown: [], written: [], played: [], kept: [] };
  const kernel = await startTool(setup, record, columns);
  const toolWindow = fakeWindow(record, saved);
  render(<ArpeggioView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  return record;
}
