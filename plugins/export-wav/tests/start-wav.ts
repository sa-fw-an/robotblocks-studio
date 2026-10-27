import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Booking, HeadlessRender, Project } from '@rbs/plugin-api';
import type { RenderedSound, SoundRenderService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** What the stand-in `sound.render` was asked to make. */
type OfflineRender = { bookings: readonly Booking[]; seconds: number; sampleRate: number };

/** A project for exporters that never read it. */
const ANY_PROJECT: Project = {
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

// One frame of silence, so the WAV file is easy to check.
export const ONE_SILENT_FRAME: RenderedSound = {
  sampleRate: 44100,
  channels: [new Float32Array(1), new Float32Array(1)],
};

// A plugin's tests may not import another plugin, so `sound` is a stand-in that keeps what it is asked (03 §13).
function soundStandIn(offlineRenders: OfflineRender[]) {
  const renderer: SoundRenderService = {
    renderOffline(bookings, seconds, sampleRate) {
      offlineRenders.push({ bookings, seconds, sampleRate });
      return Promise.resolve(ONE_SILENT_FRAME);
    },
  };
  const label = { name: 'sound', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const standIn = definePlugin({
    start(api) {
      api.services.provide('sound.render', renderer);
    },
  });
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standIn) };
}

/** Starts export-wav with only its needs, and a way to run its exporter on a render made up by the test. */
export async function startWav() {
  const offlineRenders: OfflineRender[] = [];
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, soundStandIn(offlineRenders)],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  const exportRender = async (render: HeadlessRender, maxTimes: (number | undefined)[] = []) => {
    const exporter = kernel.registry.exporters.get('export-wav.wav');
    if (exporter === undefined) throw new Error('export-wav added no exporter');
    const ctx = {
      api: kernel.apiFor(info.name),
      render: (options?: { maxTime?: number }) => {
        maxTimes.push(options?.maxTime);
        return Promise.resolve(render);
      },
      blocksPicture: () => '',
      playerPage: () => Promise.resolve(''),
    };
    return exporter.run(ANY_PROJECT, ctx);
  };
  return { kernel, offlineRenders, exportRender };
}
