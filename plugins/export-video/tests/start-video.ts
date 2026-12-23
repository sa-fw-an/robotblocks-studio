import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Booking, HeadlessRender, PluginApi, Project } from '@rbs/plugin-api';
import type { RenderedSound, SoundRenderService } from '../../sound/services';
import type { StagePictureService } from '../../stage/services';
import contents from '../main';
import info from '../plugin';

/** What the stand-in `sound.render` was asked to make. */
type OfflineRender = { bookings: readonly Booking[]; seconds: number; sampleRate: number };

/** What the stand-in `stage.picture` was asked to film: the bookings and the canvas size. */
type Filming = { bookings: readonly Booking[]; width: number; height: number };

/** A project for exporters that never read it. */
const ANY_PROJECT: Project = {
  format: 1,
  id: 'p_any',
  title: 'Any',
  created: '2026-11-02T00:00:00Z',
  modified: '2026-11-02T00:00:00Z',
  app: '0.1.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

/** 2.5 s of sound at 4 samples a second, so its pieces are easy to check. The left channel counts 1 to 10, the right 11 to 20. */
const TEST_SOUND: RenderedSound = {
  sampleRate: 4,
  channels: [
    new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
    new Float32Array([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]),
  ],
};

/** A plugin's tests may not import another plugin, so each need is a stand-in that keeps what it is asked. */
export function standIn(name: string, start: (api: PluginApi) => void): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const plugin = definePlugin({ start });
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(plugin) };
}

// Each paint and each added frame goes in `log`, like `paint 0` then `frame 0`, so their order shows.
function stageStandIn(filmings: Filming[], log: string[]): CatalogEntry {
  const picture: Pick<StagePictureService, 'startFilm'> = {
    startFilm(bookings, { width, height }) {
      filmings.push({ bookings, width, height });
      return Promise.resolve({ paintAt: (runTime) => log.push(`paint ${runTime}`) });
    },
  };
  return standIn('stage', (api) => {
    api.services.provide('stage.picture', picture);
  });
}

function soundStandIn(offlineRenders: OfflineRender[]): CatalogEntry {
  const renderer: SoundRenderService = {
    renderOffline(bookings, seconds, sampleRate) {
      offlineRenders.push({ bookings, seconds, sampleRate });
      return Promise.resolve(TEST_SOUND);
    },
  };
  return standIn('sound', (api) => {
    api.services.provide('sound.render', renderer);
  });
}

/** Starts export-video with the stage, and the sound plugin too if `hasSound`. Gives a way to run its exporter on a made-up render. */
export async function startVideo(hasSound: boolean, log: string[] = []) {
  const offlineRenders: OfflineRender[] = [];
  const filmings: Filming[] = [];
  const announced: string[] = [];
  const maxTimes: (number | undefined)[] = [];
  const progress: number[] = [];
  const canceller = new AbortController();
  const needs = [stageStandIn(filmings, log), ...(hasSound ? [soundStandIn(offlineRenders)] : [])];
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, ...needs],
    chosen: hasSound ? [info.name, 'sound'] : [info.name],
    base: {
      ...makeBaseStandIns(),
      findText: (key) => key,
      announce: (words) => announced.push(words),
    },
    reportError: (error) => {
      throw error;
    },
  });
  const exportRender = (render: HeadlessRender) => {
    const exporter = kernel.registry.exporters.get('export-video.mp4');
    if (exporter === undefined) throw new Error('export-video added no exporter');
    const ctx = {
      api: kernel.apiFor(info.name),
      render: (options?: { maxTime?: number }) => {
        maxTimes.push(options?.maxTime);
        return Promise.resolve(render);
      },
      blocksPicture: () => '',
      playerPage: () => Promise.resolve(''),
      showProgress: (share: number) => progress.push(share),
      signal: canceller.signal,
    };
    return exporter.run(ANY_PROJECT, ctx);
  };
  return {
    kernel,
    offlineRenders,
    filmings,
    announced,
    maxTimes,
    progress,
    canceller,
    exportRender,
  };
}
