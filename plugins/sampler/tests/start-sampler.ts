import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type {
  AddedFile,
  EditStep,
  PluginContents,
  Project,
  ProjectAsset,
  ProjectBlock,
} from '@rbs/plugin-api';
import type { InstrumentSource, NoteBooking, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** A sound file the project holds, as `api.assets.store` would give it back. */
export const VOICE_FILE: ProjectAsset = {
  id: 'a1',
  name: 'voice.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'hash-voice',
  file: 'assets/hash-voice.wav',
};

/** What the fake base and sound service were asked. */
type Calls = {
  registered: [string, InstrumentSource][];
  loaded: string[][];
  previews: Omit<NoteBooking, 'at'>[];
  stored: AddedFile[];
  steps: EditStep[];
};

function makeFakeSound(calls: Calls): SoundService {
  return {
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
  };
}

/** A project with one sampler block holding these blocks, and the voice file among its assets. */
export function samplerProject(inside: ProjectBlock[] = []): Project {
  const blocks: Project['blocks'] = { top: { name: 'sampler.sampler' } };
  inside.forEach((block, index) => {
    const id = `in${index + 1}`;
    const next = index + 1 < inside.length ? { next: `in${index + 2}` } : {};
    blocks[id] = { ...block, ...next };
  });
  if (inside.length > 0) blocks.top = { name: 'sampler.sampler', inside: { do: 'in1' } };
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
    assets: [VOICE_FILE],
    stacks: [{ top: 'top', x: 0, y: 0 }],
    blocks,
  };
}

// A plugin's tests may not import another plugin, so each need is a stand-in (03 §13).
function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

/** Starts sampler with only its needs, over a project the test can swap. Stored files come back as the voice file. */
export async function startSampler(project: Project) {
  const calls: Calls = { registered: [], loaded: [], previews: [], stored: [], steps: [] };
  const sound = makeFakeSound(calls);
  const shown = { project };
  const base = makeBaseStandIns();
  base.findText = (fullKey) => fullKey;
  base.program = {
    read: () => shown.project,
    apply: (step) => calls.steps.push(step),
    findSlotValues: () => [],
  };
  base.assets = {
    store: (file) => {
      calls.stored.push(file);
      return Promise.resolve(VOICE_FILE);
    },
    read: () => Promise.resolve(new Uint8Array([1, 2, 3, 4])),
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
  return { kernel, calls, shown };
}
