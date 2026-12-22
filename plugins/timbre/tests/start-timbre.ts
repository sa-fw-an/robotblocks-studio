import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { EditStep, PluginContents, Project, ProjectBlock } from '@rbs/plugin-api';
import type { InstrumentSource, NoteBooking, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** What the fake sound service was asked: each instrument added, each load and each preview. */
export type SoundCalls = {
  registered: [string, InstrumentSource][];
  loaded: string[][];
  previews: Omit<NoteBooking, 'at'>[];
};

/** A sound service that only writes down what it is asked. */
function makeFakeSound(): { sound: SoundService; calls: SoundCalls } {
  const calls: SoundCalls = { registered: [], loaded: [], previews: [] };
  const sound: SoundService = {
    registerInstrument: (name, source) => calls.registered.push([name, source]),
    listInstruments: () => [],
    listTunedInstruments: () => [],
    load: (instruments) => {
      calls.loaded.push([...instruments]);
      return Promise.resolve({ failed: [] });
    },
    play: () => undefined,
    hit: () => undefined,
    playNow: (note) => calls.previews.push(note),
    hitNow: () => undefined,
    setMasterVolume: () => undefined,
    silence: () => undefined,
    stopInstrument: () => undefined,
    holdNow: () => undefined,
    bendNow: () => undefined,
    releaseNow: () => undefined,
    playPreview: () => () => undefined,
  };
  return { sound, calls };
}

/** A project with one timbre block called `name`, holding these blocks top to bottom. */
export function timbreProject(name: string, inside: ProjectBlock[] = []): Project {
  const ids = inside.map((_block, index) => `in${index + 1}`);
  const blocks: Project['blocks'] = {
    top: { name: 'timbre.timbre', slots: { name }, ...(ids[0] ? { inside: { do: ids[0] } } : {}) },
  };
  inside.forEach((block, index) => {
    const next = ids[index + 1];
    blocks[`in${index + 1}`] = next === undefined ? block : { ...block, next };
  });
  return {
    format: 1,
    id: 'test',
    title: 'Test',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'top', x: 0, y: 0 }],
    blocks,
  };
}

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

/** Starts timbre with only its needs, over a project the test can swap, and records every edit step. */
export async function startTimbre(project: Project) {
  const { sound, calls } = makeFakeSound();
  const steps: EditStep[] = [];
  const shown = { project };
  const base = makeBaseStandIns();
  base.findText = (fullKey) => fullKey;
  base.program = {
    read: () => shown.project,
    apply: (step) => steps.push(step),
    findSlotValues: () => [],
  };
  // The fake run prints nothing, so every plugged block gives nothing.
  base.engine = {
    ...base.engine,
    renderHeadless: () =>
      Promise.resolve({ bookings: [], messages: [], endReason: 'finished', endTime: 0 }),
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('sound', {
        start(api) {
          api.services.provide('sound', sound);
        },
      }),
      standIn('music', { palettes: [{ name: 'tone', color: 'tone' }] }),
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return { kernel, calls, steps, shown };
}
