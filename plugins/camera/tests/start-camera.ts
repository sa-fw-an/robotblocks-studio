import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Project, ProjectBlock } from '@rbs/plugin-api';
import type { Camera, CameraDevices } from '../camera';
import { makeCameraPlugin } from '../main';
import info from '../plugin';
import type { CameraPhotoService, CameraStreamService } from '../services';

/** A fake camera: says yes or no, sees one picture, and records what happens; `allow` answers every waiting ask. */
export function makeFakeDevices(isAllowed = true, whileWatching: () => void = () => undefined) {
  const events: string[] = [];
  const stream = {
    getTracks: () => [{ stop: () => events.push('track stopped') }],
  } as unknown as MediaStream; // A fake stream: the camera only stops its tracks.
  const waitingAsks: ((stream: MediaStream) => void)[] = [];
  const devices: CameraDevices = {
    askForStream: () => {
      events.push('asked');
      if (!isAllowed) return Promise.reject(new Error('NotAllowedError'));
      return new Promise((resolve) => waitingAsks.push(resolve));
    },
    watch: () => {
      whileWatching();
      return Promise.resolve({
        snapshot: () => 'data:image/jpeg;base64,AAAA',
        close: () => events.push('video closed'),
      });
    },
  };
  return {
    devices,
    events,
    allow: () => {
      for (const resolve of waitingAsks.splice(0)) resolve(stream);
    },
  };
}

function standIn(name: string): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({}) };
}

function projectWith(blocks: Record<string, ProjectBlock>): Project {
  const made = '2026-10-22T00:00:00Z';
  const empty = { format: 1, id: 'p_test', title: '', created: made, modified: made, app: '' };
  return { ...empty, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

/** Starts camera on fake devices, with stand-ins for its needs and a project of these blocks. */
export async function startCamera(
  devices: CameraDevices,
  blocks: Record<string, ProjectBlock> = {},
) {
  const announced: string[] = [];
  const render = { isRunning: false };
  const base = makeBaseStandIns();
  base.engine = { ...base.engine, isRendering: () => render.isRunning };
  base.findText = (key) => key;
  base.announce = (words) => announced.push(words);
  base.program = { ...base.program, read: () => projectWith(blocks) };
  const contents = makeCameraPlugin(devices);
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, standIn('stage'), standIn('media')],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  const api = kernel.apiFor(info.name);
  return {
    kernel,
    announced,
    render,
    camera: api.services.get<Camera>('camera'),
    photo: api.services.get<CameraPhotoService>('camera.photo'),
    stream: api.services.get<CameraStreamService>('camera.stream'),
    prepare: (isHeadless: boolean) => contents.run?.prepare?.(api, { isHeadless }),
    pressStop: () => contents.run?.stopped?.(api),
  };
}
