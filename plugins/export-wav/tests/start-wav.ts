import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Booking, HeadlessRender, Project } from '@rbs/plugin-api';
import type { RenderedSound, SoundOutputService, SoundRenderService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** What the stand-in `sound.render` was asked to make. */
type OfflineRender = { bookings: readonly Booking[]; seconds: number; sampleRate: number };

/** A project for exporters that never read it. */
export const ANY_PROJECT: Project = {
  format: 1,
  id: 'p_any',
  title: 'Any',
  created: '2026-10-22T00:00:00Z',
  modified: '2026-10-22T00:00:00Z',
  app: '0.1.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

// A steady quiet sound for as long as asked, so it shows where two pieces overlap.
function steadySound(seconds: number, sampleRate: number): RenderedSound {
  const channel = new Float32Array(Math.round(seconds * sampleRate)).fill(0.25);
  return { sampleRate, channels: [channel, channel] };
}

// A plugin's tests may not import another plugin, so `sound` is a stand-in that keeps what it is asked.
function soundStandIn(offlineRenders: OfflineRender[], release: () => void) {
  const renderer: SoundRenderService = {
    renderOffline(bookings, seconds, sampleRate) {
      offlineRenders.push({ bookings, seconds, sampleRate });
      return Promise.resolve(steadySound(seconds, sampleRate));
    },
  };
  const output: SoundOutputService = {
    captureStream: () => ({ stream: {} as MediaStream, release }), // A fake: nothing reads it.
  };
  const label = { name: 'sound', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const standIn = definePlugin({
    start(api) {
      api.services.provide('sound.render', renderer);
      api.services.provide('sound.output', output);
    },
  });
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standIn) };
}

/** Starts export-wav with only its needs, and says whether it let go of the captured sound. */
export async function startWithSound(offlineRenders: OfflineRender[], base: BaseParts) {
  let hasReleased = false;
  const release = () => {
    hasReleased = true;
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      soundStandIn(offlineRenders, release),
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return { kernel, isReleased: () => hasReleased };
}

/** What a test may watch or do while a file is made. */
type Watch = { maxTimes?: (number | undefined)[]; shares?: number[]; signal?: AbortSignal };

/** Starts export-wav, and a way to run its exporter on a render made up by the test. */
export async function startWav() {
  const offlineRenders: OfflineRender[] = [];
  const { kernel } = await startWithSound(offlineRenders, makeBaseStandIns());
  const exportRender = async (render: HeadlessRender, watch: Watch = {}) => {
    const exporter = kernel.registry.exporters.get('export-wav.wav');
    if (exporter === undefined) throw new Error('export-wav added no exporter');
    const ctx = {
      api: kernel.apiFor(info.name),
      render: (options?: { maxTime?: number }) => {
        watch.maxTimes?.push(options?.maxTime);
        return Promise.resolve(render);
      },
      blocksPicture: () => '',
      playerPage: () => Promise.resolve(''),
      showProgress: (share: number) => watch.shares?.push(share),
      signal: watch.signal ?? new AbortController().signal,
    };
    return exporter.run(ANY_PROJECT, ctx);
  };
  return { kernel, offlineRenders, exportRender };
}
