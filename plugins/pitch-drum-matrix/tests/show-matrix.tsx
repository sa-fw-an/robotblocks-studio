import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { MusicKeyService } from '../../music/services';
import type { HitBooking, NoteBooking, PreviewStep, SoundService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { MatrixView } from '../matrix-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played, and what its window kept. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  // The blocks it asked the editor to show.
  shown: string[];
  played: Omit<NoteBooking, 'at'>[];
  hits: Omit<HitBooking, 'at'>[];
  kept: PlainValue[];
};

const findEnglish = makeFindWords({ [info.name]: english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

const DRUM_NAMES: Record<string, string> = {
  'drums.kick': 'kick drum',
  'drums.snare': 'snare drum',
  'drums.ride-bell': 'ride bell',
  'drums.open-hi-hat': 'open hi hat',
};

function drumName(instrument: string): string {
  return DRUM_NAMES[instrument] ?? instrument;
}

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
    addActionStep: (_project, _action, label) => ({
      label,
      source: 'tool',
      changes: [],
      focus: [],
    }),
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

// Like the real preview, each step sounds at its own time, on page timers here.
function playInTime(
  record: ToolRecord,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): () => void {
  let milliseconds = 0;
  const timers = steps.map((step, place) => {
    const timer = setTimeout(() => {
      record.played.push(...step.notes);
      record.hits.push(...step.hits);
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

function startTool(setup: FoundBlock[], record: ToolRecord, key: MusicKeyService) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const sound: Pick<SoundService, 'playPreview'> = {
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record) }),
      makeServicePlugin('music', { 'music.pitches': PITCHES, 'music.key': key }),
      makeServicePlugin('drums', { 'drums.names': { nameOf: drumName } }),
      makeServicePlugin('sound', { sound }),
    ],
    [info.name],
    base,
  );
}

/** Shows the Pitch-Drum Matrix with only its needs as stand-ins, opened from a tool block holding `setup`, in `key`, with what its window kept before. */
export async function showMatrix(setup: FoundBlock[] = [], key = F_MAJOR_KEY, saved?: PlainValue) {
  const record: ToolRecord = {
    applied: [],
    shown: [],
    written: [],
    played: [],
    hits: [],
    kept: [],
  };
  const kernel = await startTool(setup, record, key);
  const toolWindow = fakeWindow(record, saved);
  render(<MatrixView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  return record;
}
