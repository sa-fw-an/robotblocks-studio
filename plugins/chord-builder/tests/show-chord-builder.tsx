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
import type { MusicPitchesService } from '../../music/services';
import type { NoteBooking, PreviewStep, SoundService } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import { ChordBuilderView } from '../chord-builder-view';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

/** What the tool did: the steps it applied, the blocks it wrote, what it played, what it kept for its tool block
 * and for the whole tool. */
export type ToolRecord = {
  applied: EditStep[];
  written: NewBlock[][];
  played: Omit<NoteBooking, 'at'>[];
  keptWork: PlainValue[];
  /** The edit step kept together with each piece of work, if any. */
  keptWith: (EditStep | undefined)[];
  keptForTool: PlainValue[];
};

// The project's tempo in the stand-in: 120 beats a minute, so a beat is half a second.
export const TEMPO = 120;

/** What the tool is opened with: the blocks inside its tool block, its bars, and what this browser kept for its
 * tool block (`savedWork`) and for the whole tool (`saved`). */
export type Opening = {
  setup?: FoundBlock[];
  bars?: number;
  savedWork?: PlainValue;
  saved?: PlainValue;
};

// Music's pitch reader stand-in: equal temperament with A4 (57 semitones above C0) at 440 Hz.
const PITCHES: MusicPitchesService = {
  semitonesOf: () => undefined,
  hertzOfSemitones: (semitones) => 440 * 2 ** ((semitones - 57) / 12),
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

function projectWithToolBlock(bars: number): Project {
  return {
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
    blocks: { tool1: { name: 'chord-builder.chord-builder', slots: { bars } } },
  };
}

function notInThisFake(): never {
  throw new Error('This tool should not need this');
}

function fakeTools(setup: FoundBlock[], record: ToolRecord): ToolsService {
  const emptyStep = (label: string): EditStep => ({
    label,
    source: 'tool',
    changes: [],
    focus: [],
  });
  return {
    listSetup: () => setup,
    addStackStep: (_project, blocks, label) => {
      record.written.push([...blocks]);
      return emptyStep(label);
    },
    writeAgainStep: notInThisFake,
    stillMade: notInThisFake,
    blocksToUpdate: notInThisFake,
    addStacksStep: (_project, _stacks, label) => emptyStep(label),
    addActionStep: (_project, _action, label) => emptyStep(label),
  };
}

function fakeWindow(opening: Opening, record: ToolRecord): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    openedFrom: 'tool1',
    saved: opening.saved,
    savedWork: opening.savedWork,
    saveWork: (value, step) => {
      record.keptWork.push(value);
      record.keptWith.push(step);
      if (step !== undefined) record.applied.push(step);
    },
    save: (value) => record.keptForTool.push(value),
  };
}

// Like the real preview, each step sounds at its own time, on page timers here; the first sounds at once.
function playInTime(
  record: ToolRecord,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  let milliseconds = 0;
  steps.forEach((step, place) => {
    const sound = () => {
      record.played.push(...step.notes);
      showStep(place);
    };
    if (place === 0) sound();
    else timers.push(setTimeout(sound, milliseconds));
    milliseconds += step.seconds * 1000;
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

function startTool(opening: Opening, record: ToolRecord) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    ...base.program,
    read: () => projectWithToolBlock(opening.bars ?? 4),
    apply: (step) => record.applied.push(step),
  };
  const sound = fakeSound(record);
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', (api) => {
        api.services.provide('tools', fakeTools(opening.setup ?? [], record));
      }),
      standIn('music', (api) => {
        api.services.provide('music.tempo', { projectTempo: () => TEMPO });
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

/** Shows the Chord builder with only its needs as stand-ins, opened from a tool block. */
export async function showChordBuilder(opening: Opening = {}) {
  const record: ToolRecord = {
    applied: [],
    written: [],
    played: [],
    keptWork: [],
    keptWith: [],
    keptForTool: [],
  };
  const kernel = await startTool(opening, record);
  render(
    <ChordBuilderView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(opening, record)} />,
  );
  return record;
}
