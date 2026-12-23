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
import type { CameraStreamService } from '../../camera/services';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { HitBooking, NoteBooking } from '../../sound/services';
import type { FoundBlock, ToolsService } from '../../tools/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { ScannerView } from '../tools/scanner-view';

/** What the tool did: the steps it applied, the blocks it asked the tools service to write, what it played and said. */
export type ToolRecord = {
  applied: EditStep[];
  written: { word: string; blocks: NewBlock[] }[];
  played: Omit<NoteBooking, 'at'>[];
  hits: Omit<HitBooking, 'at'>[];
  announced: string[];
  unsavedWork: boolean[];
};

// The project's tempo in the stand-in: 120 quarter notes a minute, so a column (a 1/8 note) is a quarter of a second.
const TEMPO = 120;

// The key's notes in the stand-in: C major from do 4 to do 5.
const C_MAJOR = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const NAME_STEPS = [0, 2, 4, 5, 7, 9, 11];
// Music's key speller for C major, the stand-in's key: letters, black keys as sharps.
const C_MAJOR_LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// The same pitches as music shows them in the app's default pitch names, solfège.
const C_MAJOR_WORDS = [
  'do',
  'do♯',
  're',
  're♯',
  'mi',
  'fa',
  'fa♯',
  'sol',
  'sol♯',
  'la',
  'la♯',
  'ti',
];
const KEY: MusicKeyService = {
  scaleNotes: (count) =>
    Array.from({ length: count }, (_unused, degree) => ({
      name: C_MAJOR[degree % 7] ?? 'do',
      octave: 4 + Math.floor(degree / 7),
    })),
  spellPitch: () => ({ name: 'do', octave: 4 }),
  spellInProjectKey: (semitones) => ({
    name: C_MAJOR_LETTERS[semitones % 12] ?? 'C',
    octave: Math.floor(semitones / 12),
  }),
  pitchWordsInProjectKey: (semitones) =>
    `${C_MAJOR_WORDS[semitones % 12] ?? 'do'} ${String(Math.floor(semitones / 12))}`,
  listenToKeyChanges: () => () => undefined,
  spellingNow: () => '',
};

/** The `music.key` stand-in for a person who picked letters as their pitch names. */
export const LETTERS_KEY: MusicKeyService = {
  ...KEY,
  pitchWordsInProjectKey: (semitones) =>
    `${(C_MAJOR_LETTERS[semitones % 12] ?? 'C').replace('#', '♯')} ${String(Math.floor(semitones / 12))}`,
};

/** A `music.key` stand-in in solfège that switches to letters while the tool is open, as a changed spelling does. */
export function changingKey() {
  let keyNow = KEY;
  const redraws = new Set<() => void>();
  const key: MusicKeyService = {
    ...KEY,
    pitchWordsInProjectKey: (semitones) => keyNow.pitchWordsInProjectKey(semitones),
    listenToKeyChanges: (redraw) => {
      redraws.add(redraw);
      return () => redraws.delete(redraw);
    },
    spellingNow: () => (keyNow === KEY ? 'solfège' : 'letters'),
  };
  const changeToLetters = () => {
    keyNow = LETTERS_KEY;
    redraws.forEach((redraw) => {
      redraw();
    });
  };
  return { key, changeToLetters };
}
// Semitones above C0 of each name, read as fixed do; hertz are the semitones, to keep checks short.
const PITCHES: MusicPitchesService = {
  semitonesOf: ({ name, octave }) => octave * 12 + (NAME_STEPS[C_MAJOR.indexOf(name)] ?? 0),
  hertzOfSemitones: (semitones) => semitones,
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

function fakeTools(record: ToolRecord, setup: FoundBlock[]): ToolsService {
  return {
    listSetup: () => setup,
    addStackStep: (_project, _blocks, label) => ({ label, source: 'tool', changes: [], focus: [] }),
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
      record.written.push({ word, blocks: [...blocks] });
      return { label, source: 'tool', changes: [], focus: [] };
    },
  };
}

function fakeWindow(record: ToolRecord): ToolWindow {
  return {
    ...makeToolWindowStandIn(),
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
  };
}

function musicStandIns(
  record: ToolRecord,
  key: MusicKeyService,
  setup: FoundBlock[],
): CatalogEntry[] {
  const sound = {
    playNow: (note: Omit<NoteBooking, 'at'>) => record.played.push(note),
    hitNow: (hit: Omit<HitBooking, 'at'>) => record.hits.push(hit),
  };
  return [
    standIn('tools', (api) => {
      api.services.provide('tools', fakeTools(record, setup));
    }),
    standIn('music', (api) => {
      api.services.provide('music.tempo', { projectTempo: () => TEMPO });
      api.services.provide('music.pitches', PITCHES);
      api.services.provide('music.key', key);
    }),
    standIn('sound', (api) => {
      api.services.provide('sound', sound);
    }),
    standIn('drums', (api) => {
      const nameOf = (instrument: string) => `${instrument.replace('drums.', '')} drum`;
      api.services.provide('drums.names', { nameOf });
    }),
    standIn('logic'),
  ];
}

// The plugins the scanner uses only when they are on.
type OptionalPlugins = { camera: CameraStreamService | undefined; hasDrums: boolean };

function startTool(
  record: ToolRecord,
  { camera, hasDrums }: OptionalPlugins,
  key: MusicKeyService,
  setup: FoundBlock[],
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = (key) => record.announced.push(key);
  base.program = {
    ...base.program,
    read: () => PROJECT,
    apply: (step) => record.applied.push(step),
  };
  const cameraStandIn = standIn('camera', (api) => {
    if (camera !== undefined) api.services.provide('camera.stream', camera);
  });
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      ...musicStandIns(record, key, setup),
      cameraStandIn,
    ],
    chosen: [
      info.name,
      ...(camera === undefined ? [] : ['camera']),
      ...(hasDrums ? ['drums'] : []),
    ],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

/** Shows the Lego Scanner with its needs as stand-ins, the camera only when one is handed in, and drums unless `hasDrums` is false. `setup` is the blocks in its tool block's mouth. */
export async function showScanner(
  camera?: CameraStreamService,
  key = KEY,
  setup: FoundBlock[] = [],
  hasDrums = true,
) {
  const record: ToolRecord = {
    applied: [],
    written: [],
    played: [],
    hits: [],
    announced: [],
    unsavedWork: [],
  };
  const kernel = await startTool(record, { camera, hasDrums }, key, setup);
  const shown = render(
    <ScannerView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />,
  );
  return { ...record, close: shown.unmount };
}
