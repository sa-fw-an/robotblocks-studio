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
import type { NoteBooking, SoundService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { StaircaseView } from '../staircase-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played, and what its window kept. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  kept: PlainValue[];
};

// The project's tempo in the stand-in: 120 beats a minute, so a beat is half a second.
export const TEMPO = 120;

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
    addActionStep: (_project, { word, blocks }, label) => {
      record.written.push([
        { name: 'logic.action', slots: { name: word }, inside: { do: [...blocks] } },
      ]);
      return { label, source: 'tool', changes: [], focus: [] };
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

// The preview plays every step at once, so a test sees what a whole play sounds.
function fakeSound(record: ToolRecord): Pick<SoundService, 'playPreview'> {
  return {
    playPreview(steps, showStep) {
      steps.forEach((step, place) => {
        record.played.push(...step.notes);
        showStep(place);
      });
      showStep(undefined);
      return () => undefined;
    },
  };
}

function startTool(setup: FoundBlock[], record: ToolRecord, key: MusicKeyService) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const sound = fakeSound(record);
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(setup, record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tempo', { projectTempo: () => TEMPO });
        api.services.provide('music.pitches', PITCHES);
        api.services.provide('music.key', key);
      }),
      standIn('sound', (api) => {
        api.services.provide('sound', sound);
      }),
      standIn('logic'),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

/** Shows the Pitch Staircase with only its needs as stand-ins, opened from a tool block holding `setup`, in `key`, with what its window kept before. */
export async function showStaircase(
  setup: FoundBlock[] = [],
  key = F_MAJOR_KEY,
  saved?: PlainValue,
) {
  const record: ToolRecord = { applied: [], written: [], played: [], kept: [] };
  const kernel = await startTool(setup, record, key);
  const toolWindow = fakeWindow(record, saved);
  render(<StaircaseView api={kernel.apiFor(info.name)} toolWindow={toolWindow} />);
  return record;
}
