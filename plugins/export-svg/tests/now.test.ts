import { makeBaseStandIns } from '@rbs/kernel';
import type { ExportCtx, Project } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { StageEndPicture, StagePictureService } from '../../stage/services';
import contents from '../main';
import type { ExportSvgService } from '../services';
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

const PROJECT: Project = { ...EMPTY_PROJECT, title: 'Drawing' };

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
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('stage', { 'stage.picture': picture }),
      makePlugin('logic'),
    ],
    [info.name],
    makeBaseStandIns(),
  );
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

test('the save SVG block saves nothing while another export runs the project', async () => {
  const { api } = await startWithStage();
  const isRendering = vi.spyOn(api.engine, 'isRendering').mockReturnValue(true);
  const bookVisual = vi.spyOn(api.time, 'bookVisual').mockReturnValue(undefined);
  const service = api.services.get<ExportSvgService>('export-svg');

  service.saveWhenHeard('drawing.svg', 1, true);
  expect(bookVisual).not.toHaveBeenCalled();

  isRendering.mockReturnValue(false);
  service.saveWhenHeard('drawing.svg', 1, true);
  expect(bookVisual).toHaveBeenCalledOnce();
});
