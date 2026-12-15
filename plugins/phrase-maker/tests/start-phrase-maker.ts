import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, ProgramApi, Project } from '@rbs/plugin-api';
import type { MusicKeyService } from '../../music/services';
import type { HitBooking, NoteBooking, PreviewStep, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { makeProject } from './projects';
import { F_MAJOR_KEY, PITCHES } from './pitches-stand-in';

/** Everything the plugin asked of its stand-ins, so tests can check it. */
type Asked = {
  applied: EditStep[];
  notes: Omit<NoteBooking, 'at'>[];
  hits: Omit<HitBooking, 'at'>[];
  announced: string[];
};

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

function findEnglish(fullKey: string): string {
  let found: PlainValue = { 'phrase-maker': english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

function notInThisFake(): never {
  throw new Error('The Phrase Maker should not need this');
}

function makeFakeSound(record: Asked, hasDrums: boolean): SoundService {
  const instruments = [
    'sound.electronic-synth',
    ...(hasDrums ? ['drums.snare', 'drums.kick'] : []),
  ];
  return {
    listInstruments: () => instruments,
    playNow: (note) => record.notes.push(note),
    hitNow: (hit) => record.hits.push(hit),
    registerInstrument: notInThisFake,
    listTunedInstruments: notInThisFake,
    load: notInThisFake,
    play: notInThisFake,
    hit: notInThisFake,
    setMasterVolume: notInThisFake,
    silence: notInThisFake,
    stopInstrument: notInThisFake,
    holdNow: notInThisFake,
    releaseNow: notInThisFake,
    playPreview: (steps, showStep) => playInTime(record, steps, showStep),
  };
}

// Like the real preview, each step sounds and lights up at its own time, on page timers here.
function playInTime(
  record: Asked,
  steps: readonly PreviewStep[],
  showStep: (step: number | undefined) => void,
): () => void {
  let milliseconds = 0;
  const timers = steps.map((step, place) => {
    const timer = setTimeout(() => {
      record.notes.push(...step.notes);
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

// Music's stand-in gives the project tempo, which the preview plays at, its pitch reader and its key speller.
function musicAt(bpm: number, musicKey: MusicKeyService): CatalogEntry {
  return standIn('music', {
    start: (api) => {
      api.services.provide('music.tempo', { projectTempo: () => bpm });
      api.services.provide('music.pitches', PITCHES);
      api.services.provide('music.key', musicKey);
    },
  });
}

// The turtle's stand-in only gives its service, which tells the Phrase Maker it is on.
const TURTLE = standIn('turtle', {
  start: (api) => {
    api.services.provide('turtle', {});
  },
});

// It shows whatever project the test put in `shown`, and only records the edit steps it is given.
function makeFakeProgram(shown: { project: Project }, record: Asked): ProgramApi {
  return {
    read: () => shown.project,
    apply: (step) => record.applied.push(step),
    findSlotValues: notInThisFake,
  };
}

/** Starts the Phrase Maker with stand-ins for its needs and a fake sound. A test swaps `shown.project` to act out an undo. */
export async function startPhraseMaker(
  project: Project = makeProject(),
  hasDrums = true,
  bpm = 90,
  {
    hasTurtle = false,
    musicKey = F_MAJOR_KEY,
  }: { hasTurtle?: boolean; musicKey?: MusicKeyService } = {},
) {
  const record: Asked = { applied: [], notes: [], hits: [], announced: [] };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = (words) => record.announced.push(words);
  const shown = { project };
  base.program = makeFakeProgram(shown, record);
  const sound = makeFakeSound(record, hasDrums);
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', {
        palettes: [{ name: 'tools', color: 'tools' }],
        colors: { tools: 'green' },
      }),
      standIn('sound', {
        start: (api) => {
          api.services.provide('sound', sound);
        },
      }),
      musicAt(bpm, musicKey),
      standIn('logic', {}),
      ...(hasTurtle ? [TURTLE] : []),
    ],
    chosen: hasTurtle ? [info.name, 'turtle'] : [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return { kernel, api: kernel.apiFor(info.name), record, shown };
}
