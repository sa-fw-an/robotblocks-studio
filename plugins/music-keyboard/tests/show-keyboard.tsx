import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, NewBlock, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { makeServicePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import type { MusicKeyService } from '../../music/services';
import type { HitBooking, NoteBooking, PreviewStep } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { KeyboardView } from '../keyboard-view';
import { isTempo } from './is-tempo';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played, the keys it held and let go of, and what its window kept. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  // The blocks it asked the editor to show.
  shown: string[];
  writtenOver: string[][];
  played: Omit<NoteBooking, 'at'>[];
  held: Omit<NoteBooking, 'at' | 'length'>[];
  released: string[];
  hits: Omit<HitBooking, 'at'>[];
  kept: PlainValue[];
};

const findEnglish = makeFindWords({ [info.name]: english });

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Song' };

function notInThisFake(): never {
  throw new Error('The Music keyboard should not need this');
}

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
  return {
    listSetup: () => setup,
    // The blocks written last are still there, so the next Make blocks writes over them.
    stillMade: () => (record.written.length === 0 ? [] : ['new1']),
    writeAgainStep: (_project, { blocks, made, label }) => {
      record.written.push([...blocks]);
      record.writtenOver.push([...made]);
      return { step: { label, source: 'tool', changes: [], focus: [] }, made: ['new1'] };
    },
    blocksToUpdate: notInThisFake,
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

// Like the real preview, each step sounds at its own time, on page timers here.
function playInTime(
  record: ToolRecord,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
  nextSteps?: () => readonly PreviewStep[],
): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const playFrom = (lot: readonly PreviewStep[], before: number) => {
    let milliseconds = 0;
    for (const [place, step] of lot.entries()) {
      const sound = () => {
        record.played.push(...step.notes);
        record.hits.push(...step.hits);
        showStep(before + place);
      };
      timers.push(setTimeout(sound, milliseconds));
      milliseconds += step.seconds * 1000;
    }
    const end = () => {
      if (nextSteps === undefined) showStep(undefined);
      else playFrom(nextSteps(), before + lot.length);
    };
    timers.push(setTimeout(end, milliseconds));
  };
  playFrom(steps, 0);
  return () => {
    for (const timer of timers) clearTimeout(timer);
    showStep(undefined);
  };
}

function fakeSound(record: ToolRecord, drums: string[]) {
  return {
    playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note),
    hitNow: (hit: Omit<HitBooking, 'at'>) => record.hits.push(hit),
    holdNow: (note: Omit<NoteBooking, 'at' | 'length'>) => record.held.push(note),
    releaseNow: (channel: string) => record.released.push(channel),
    listTunedInstruments: () => ['sound.electronic-synth', 'sound.piano'],
    listInstruments: () => ['sound.piano', ...drums],
    playPreview: (
      steps: readonly PreviewStep[],
      showStep: (step: number | undefined) => void,
      nextSteps?: () => readonly PreviewStep[],
    ) => playInTime(record, steps, showStep, nextSteps),
  };
}

type Song = { bpm: number; key: MusicKeyService; drums: string[] };

// The drums' stand-in names a drum by its id in words, like `hi hat`.
const DRUMS = makeServicePlugin('drums', {
  'drums.names': {
    nameOf: (instrument: string) => instrument.replace('drums.', '').replaceAll('-', ' '),
  },
});

function startTool(setup: FoundBlock[], record: ToolRecord, { bpm, key, drums }: Song) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.program = {
    ...base.program,
    read: () => PROJECT,
  };
  const sound = fakeSound(record, drums);
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('tools', { tools: fakeTools(setup, record) }),
      makeServicePlugin('music', {
        'music.tempo': { projectTempo: () => bpm, isTempo },
        'music.pitches': PITCHES,
        'music.key': key,
      }),
      makeServicePlugin('sound', {
        sound,
        'sound.names': {
          nameOf: (instrument: string) => instrument.replace('sound.', ''),
        },
      }),
      DRUMS,
    ],
    [info.name, 'drums'],
    base,
  );
}

/** Shows the Music Keyboard with only its needs as stand-ins, opened from a tool block holding `setup`, in a project at `bpm` in `key`, with what its window kept before and the drums that are on. */
export async function showKeyboard(
  setup: FoundBlock[] = [],
  bpm = 90,
  key = F_MAJOR_KEY,
  saved?: PlainValue,
  drums = ['drums.snare', 'drums.kick'],
) {
  const record: ToolRecord = {
    applied: [],
    shown: [],
    written: [],
    writtenOver: [],
    played: [],
    held: [],
    released: [],
    hits: [],
    kept: [],
  };
  const kernel = await startTool(setup, record, { bpm, key, drums });
  const shown = render(
    <KeyboardView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record, saved)} />,
  );
  return { ...record, unmount: shown.unmount };
}
