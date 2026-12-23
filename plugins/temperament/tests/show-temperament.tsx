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
import type { MusicKeyService } from '../../music/services';
import type { NoteBooking, PreviewStep, SoundService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { TemperamentView } from '../temperament-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';
import { applyTuningChange, fakeTuning } from './tuning-stand-in';
import type { NamedStandIn, TuningRecord } from './tuning-stand-in';

export { JUST_C4_HZ } from './tuning-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played, with music's temperaments as they are now. */
export type ToolRecord = TuningRecord & {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  unsavedWork: boolean[];
  /** Sends `program.changed`, as the Program does after each edit step. */
  tellProjectChanged: () => void;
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
  throw new Error('This tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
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

// Applies a setting change as the Program would, then tells the tool, as program.changed does.
function applyStep(step: EditStep, record: ToolRecord): void {
  record.applied.push(step);
  for (const change of step.changes) applyTuningChange(change, record);
  record.tellProjectChanged();
}

function fakeWindow(record: ToolRecord): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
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
    playNow: (note) => record.played.push(note),
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
}

function startTool(
  setup: FoundBlock[],
  record: ToolRecord,
  key: MusicKeyService,
  project: Project,
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => project,
    apply: (step) => {
      applyStep(step, record);
    },
  };
  const sound = fakeSound(record);
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(setup, record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tuning', fakeTuning(record));
        api.services.provide('music.pitches', PITCHES);
        api.services.provide('music.key', key);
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

async function showWith(
  record: ToolRecord,
  setup: FoundBlock[],
  key: MusicKeyService,
  blocks: Project['blocks'] = {},
) {
  const kernel = await startTool(setup, record, key, { ...PROJECT, blocks });
  record.tellProjectChanged = () => {
    kernel.messages.send('program.changed', null);
  };
  render(<TemperamentView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  return record;
}

function makeRecord(custom: string[], octave: string, named: NamedStandIn[]): ToolRecord {
  return {
    applied: [],
    custom,
    octave,
    named,
    written: [],
    played: [],
    unsavedWork: [],
    tellProjectChanged: () => undefined,
  };
}

/** Shows the Temperament tool with only its needs as stand-ins, opened from a tool block holding `setup`, in `key`. */
export function showTemperament(
  setup: FoundBlock[] = [],
  custom = ['1/1', '9/8', '5/4'],
  octave = '2/1',
  key = F_MAJOR_KEY,
) {
  return showWith(makeRecord(custom, octave, []), setup, key);
}

/** Shows the Temperament tool in a project with these named temperaments and `blocks`, opened from a tool block holding `setup`. */
export function showWithNamed(
  named: NamedStandIn[],
  setup: FoundBlock[] = [],
  blocks: Project['blocks'] = {},
) {
  return showWith(makeRecord(['1/1', '9/8', '5/4'], '2/1', named), setup, F_MAJOR_KEY, blocks);
}
