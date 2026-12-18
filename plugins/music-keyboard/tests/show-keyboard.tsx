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
import type { HitBooking, NoteBooking, PreviewStep } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import { KeyboardView } from '../keyboard-view';
import english from '../text/en.json' with { type: 'json' };
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played, the keys it held and let go of, and what its window kept. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  held: Omit<NoteBooking, 'at' | 'length'>[];
  released: string[];
  hits: Omit<HitBooking, 'at'>[];
  unsavedWork: boolean[];
  kept: PlainValue[];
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

function startTool(setup: FoundBlock[], record: ToolRecord, bpm: number, key: MusicKeyService) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const sound = {
    playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note),
    hitNow: (hit: Omit<HitBooking, 'at'>) => record.hits.push(hit),
    holdNow: (note: Omit<NoteBooking, 'at' | 'length'>) => record.held.push(note),
    releaseNow: (channel: string) => record.released.push(channel),
    listInstruments: () => ['sound.piano', 'drums.snare', 'drums.kick'],
    playPreview: (steps: readonly PreviewStep[], showStep: (step: number | undefined) => void) =>
      playInTime(record, steps, showStep),
  };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(setup, record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tempo', { projectTempo: () => bpm });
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

/** Shows the Music Keyboard with only its needs as stand-ins, opened from a tool block holding `setup`, in a project at `bpm` in `key`, with what its window kept before. */
export async function showKeyboard(
  setup: FoundBlock[] = [],
  bpm = 90,
  key = F_MAJOR_KEY,
  saved?: PlainValue,
) {
  const record: ToolRecord = {
    applied: [],
    written: [],
    played: [],
    held: [],
    released: [],
    hits: [],
    unsavedWork: [],
    kept: [],
  };
  const kernel = await startTool(setup, record, bpm, key);
  const shown = render(
    <KeyboardView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record, saved)} />,
  );
  return { ...record, unmount: shown.unmount };
}
