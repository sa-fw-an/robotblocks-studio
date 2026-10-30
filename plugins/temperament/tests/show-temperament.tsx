import { render } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Project, ToolWindow } from '@rbs/plugin-api';
import type { MusicTuningService } from '../../music/services';
import type { NoteBooking } from '../../sound/services';
import type { FoundBlock, NewBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { countProjectChange } from '../project-changes';
import { TemperamentView } from '../temperament-view';
import english from '../text/en.json' with { type: 'json' };
import { PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, and what it played. `custom` is music's custom temperament. */
export type ToolRecord = {
  applied: EditStep[];
  custom: string[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  unsavedWork: boolean[];
};

// A plugin's tests may not import another plugin, so each need is a stand-in (03 §13).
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

// Like music's: 1/1 first, each ratio bigger than the last, all below 2/1. Ratios here are fractions or decimals.
function readRatios(words: readonly string[]): number[] | undefined {
  const ratios = words.map((word) => {
    const [top = NaN, bottom = 1] = word.split('/').map(Number);
    return top / bottom;
  });
  const isInOctave = (ratios.at(-1) ?? 2) < 2;
  return ratios[0] === 1 && isRising(ratios) && isInOctave ? ratios : undefined;
}

// Music's meantone with 19 steps stands in as equal steps: the tool only shows what music gives.
function fakeTuning(record: ToolRecord): MusicTuningService {
  return {
    ratiosOf: (name) =>
      name === 'meantone-third'
        ? Array.from({ length: 19 }, (_unused, step) => 2 ** (step / 19))
        : undefined,
    customRatios: () => record.custom,
    customRatiosChange: (ratios) =>
      readRatios(ratios) === undefined
        ? undefined
        : {
            kind: 'setSetting',
            plugin: 'music',
            setting: 'custom-temperament',
            before: record.custom.join(' '),
            after: ratios.join(' '),
          },
  };
}

// Applies a setting change as the Program would, then tells the tool, as program.changed does.
function applyStep(step: EditStep, record: ToolRecord): void {
  record.applied.push(step);
  for (const change of step.changes) {
    if (change.kind === 'setSetting' && typeof change.after === 'string') {
      record.custom = change.after.split(' ');
    }
  }
  countProjectChange();
}

function fakeWindow(record: ToolRecord): ToolWindow {
  return {
    openedFrom: 'tool1',
    mode: 'floating',
    saved: undefined,
    save: () => undefined,
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
}

function startTool(setup: FoundBlock[], record: ToolRecord) {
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

/** Shows the Temperament tool with only its needs as stand-ins, opened from a tool block holding `setup`. */
export async function showTemperament(setup: FoundBlock[] = [], custom = ['1/1', '9/8', '5/4']) {
  const record: ToolRecord = { applied: [], custom, written: [], played: [], unsavedWork: [] };
  const kernel = await startTool(setup, record);
  render(<TemperamentView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  return record;
}
