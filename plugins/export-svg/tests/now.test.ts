import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { ExportCtx, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StageEndPicture, StagePictureService } from '../../stage/services';
import contents from '../main';
import info from '../plugin';

const PICTURE_NOW: StageEndPicture = {
  background: { hue: 0, shade: 0, grey: 0 },
  grid: 'none',
  middle: { x: 0, y: 0 },
  drawings: [
    {
      kind: 'line',
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ],
      pen: { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 2 },
    },
  ],
  sprites: [],
};

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: 'Drawing',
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

function notUsed(): never {
  throw new Error('not used');
}

// A plugin's tests may not import another plugin, so the stage is a stand-in that gives only its picture now.
async function startWithStage(): Promise<ExportCtx> {
  const picture: StagePictureService = {
    colorToCss: () => 'black',
    pictureAfter: notUsed,
    paint: notUsed,
    startFilm: notUsed,
    pictureNow: () => PICTURE_NOW,
    paintNow: notUsed,
  };
  const label = { name: 'stage', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const stage = {
    info: { ...label, needs: [] },
    load: () =>
      Promise.resolve({
        start: (api: ExportCtx['api']) => {
          api.services.provide('stage.picture', picture);
        },
      }),
  };
  const logic = { info: { ...label, name: 'logic', needs: [] }, load: () => Promise.resolve({}) };
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, stage, logic],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  return {
    api: kernel.apiFor(info.name),
    render: notUsed,
    blocksPicture: notUsed,
    playerPage: notUsed,
    showProgress: () => undefined,
    signal: new AbortController().signal,
  };
}

test('"as it is now" saves the stage as it is, with no run', async () => {
  const ctx = await startWithStage();
  const exporter = contents.exporters?.find((each) => each.name === 'svg-now');

  const svg = await exporter?.run(PROJECT, ctx);

  expect(svg).toContain('<polyline points="600,450 600,440"');
});
