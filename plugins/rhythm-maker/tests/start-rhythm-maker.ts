import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Project } from '@rbs/plugin-api';
import type { HitBooking, PreviewStep, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { makeProject } from './projects';

/** Everything the plugin asked of its stand-ins, so tests can check it. */
type Asked = { applied: EditStep[]; hits: Omit<HitBooking, 'at'>[]; previews: Preview[] };

/** A preview the plugin booked, like the click to tap against. The test tells it which step sounds. */
type Preview = {
  steps: readonly PreviewStep[];
  showStep: (step: number | undefined) => void;
  isStopped: boolean;
};

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, standInContents: PluginContents = {}): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

function findEnglish(fullKey: string): string {
  let found: PlainValue = { 'rhythm-maker': english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

function notInThisFake(): never {
  throw new Error('The Rhythm Maker should not need this');
}

function makeFakeSound(asked: Asked): SoundService {
  return {
    hitNow: (hit) => asked.hits.push(hit),
    listInstruments: notInThisFake,
    playNow: notInThisFake,
    registerInstrument: notInThisFake,
    listTunedInstruments: notInThisFake,
    load: notInThisFake,
    play: notInThisFake,
    hit: notInThisFake,
    setMasterVolume: notInThisFake,
    silence: notInThisFake,
    stopInstrument: notInThisFake,
    holdNow: notInThisFake,
    bendNow: notInThisFake,
    releaseNow: notInThisFake,
    playPreview: (steps, showStep) => {
      const preview: Preview = { steps, showStep, isStopped: false };
      asked.previews.push(preview);
      return () => {
        preview.isStopped = true;
      };
    },
  };
}

// Music's stand-in gives only the project tempo, which the preview plays at.
function musicAt(bpm: number): CatalogEntry {
  return standIn('music', {
    start: (api) => {
      api.services.provide('music.tempo', { projectTempo: () => bpm });
    },
  });
}

/** Starts the Rhythm Maker with stand-ins for its needs, a project that only changes by `apply`, and a fake sound. */
export async function startRhythmMaker(project: Project = makeProject(), bpm = 90) {
  const asked: Asked = { applied: [], hits: [], previews: [] };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    read: () => project,
    apply: (step) => asked.applied.push(step),
    findSlotValues: notInThisFake,
  };
  const sound = makeFakeSound(asked);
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
      musicAt(bpm),
      standIn('drums'),
      standIn('logic'),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return { kernel, api: kernel.apiFor(info.name), asked };
}
