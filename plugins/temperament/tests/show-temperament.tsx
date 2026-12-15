import { render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type {
  Change,
  EditStep,
  PlainValue,
  PluginContents,
  Project,
  ToolWindow,
} from '@rbs/plugin-api';
import type { CustomTemperament, MusicKeyService, MusicTuningService } from '../../music/services';
import type { NoteBooking } from '../../sound/services';
import type { FoundBlock, NewBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { TemperamentView } from '../temperament-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played. `custom` and `octave` are music's custom temperament. */
export type ToolRecord = {
  applied: EditStep[];
  custom: string[];
  octave: string;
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

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
  return {
    listSetup: () => setup,
    addStackStep: (_project, blocks, label) => {
      record.written.push([...blocks]);
      return { label, source: 'tool', changes: [], focus: [] };
    },
    addStacksStep: (_project, _stacks, label) => ({
      label,
      source: 'tool',
      changes: [],
      focus: [],
    }),
    addActionStep: (_project, _word, _blocks, label) => ({
      label,
      source: 'tool',
      changes: [],
      focus: [],
    }),
  };
}

function isRising(ratios: readonly number[]): boolean {
  return ratios.every((ratio, index) => index === 0 || ratio > (ratios[index - 1] ?? 0));
}

function readRatio(word: string): number {
  const [top = NaN, bottom = 1] = word.split('/').map(Number);
  return top / bottom;
}

// Like music's: 1/1 first, each ratio bigger than the last, all below the octave. Ratios here are fractions or decimals.
function readRatios({ ratios, octave }: CustomTemperament): number[] | undefined {
  const read = ratios.map(readRatio);
  const isInOctave = (read.at(-1) ?? 2) < readRatio(octave);
  return read[0] === 1 && isRising(read) && isInOctave ? read : undefined;
}

function setSetting(setting: string, before: string, after: string): Change {
  return { kind: 'setSetting', plugin: 'music', setting, before, after };
}

/** The hertz music plays C4 at in just intonation. */
export const JUST_C4_HZ = 264;

const TEMPERAMENT_NAMES = [
  'equal',
  'just',
  'equal-5',
  'meantone-third',
  'meantone-quarter',
  'custom',
];
const JUST_RATIOS = [
  '1/1',
  '16/15',
  '9/8',
  '6/5',
  '5/4',
  '4/3',
  '45/32',
  '3/2',
  '8/5',
  '5/3',
  '9/5',
  '15/8',
];
const EQUAL_STEP_COUNTS: Record<string, number> = { equal: 12, 'equal-5': 5, 'meantone-third': 19 };

// Music's meantone with 19 steps stands in as equal steps: the tool only shows what music gives.
function fakeTuning(record: ToolRecord): MusicTuningService {
  return {
    temperamentNames: () => TEMPERAMENT_NAMES,
    writtenRatiosOf: (name) => (name === 'just' ? JUST_RATIOS : undefined),
    ratiosOf: (name) => {
      const count = EQUAL_STEP_COUNTS[name];
      if (count === undefined) return undefined;
      return Array.from({ length: count }, (_unused, step) => 2 ** (step / count));
    },
    customTemperament: () => ({ ratios: record.custom, octave: record.octave }),
    // Music's own hertz for C4 in just intonation, else equal temperament from A4 at 440 Hz.
    baseHertz: (name, base) =>
      name === 'just' && base.name === 'C' && base.octave === 4
        ? JUST_C4_HZ
        : PITCHES.hertzOfSemitones(PITCHES.semitonesOf(base) ?? 0),
    customTemperamentChanges: (custom) => {
      if (readRatios(custom) === undefined) return undefined;
      const ratios = setSetting(
        'custom-temperament',
        record.custom.join(' '),
        custom.ratios.join(' '),
      );
      if (custom.octave === record.octave) return [ratios];
      return [ratios, setSetting('custom-octave', record.octave, custom.octave)];
    },
  };
}

// Applies a setting change as the Program would, then tells the tool, as program.changed does.
function applyStep(step: EditStep, record: ToolRecord): void {
  record.applied.push(step);
  for (const change of step.changes) {
    if (change.kind !== 'setSetting' || typeof change.after !== 'string') continue;
    if (change.setting === 'custom-temperament') record.custom = change.after.split(' ');
    if (change.setting === 'custom-octave') record.octave = change.after;
  }
  record.tellProjectChanged();
}

function fakeWindow(record: ToolRecord): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
  };
}

function startTool(setup: FoundBlock[], record: ToolRecord, key: MusicKeyService) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => {
      applyStep(step, record);
    },
  };
  const sound = { playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note) };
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

/** Shows the Temperament tool with only its needs as stand-ins, opened from a tool block holding `setup`, in `key`. */
export async function showTemperament(
  setup: FoundBlock[] = [],
  custom = ['1/1', '9/8', '5/4'],
  octave = '2/1',
  key = F_MAJOR_KEY,
) {
  const record: ToolRecord = {
    applied: [],
    custom,
    octave,
    written: [],
    played: [],
    unsavedWork: [],
    tellProjectChanged: () => undefined,
  };
  const kernel = await startTool(setup, record, key);
  record.tellProjectChanged = () => {
    kernel.messages.send('program.changed', null);
  };
  render(<TemperamentView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  return record;
}
