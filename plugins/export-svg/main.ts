import { definePlugin, downloadFile } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import noBackgroundBlock from './blocks/no-background';
import saveSvgBlock from './blocks/save-svg';
import memory from './memory';
import type { ExportSvgService } from './services';
import { writeSvg } from './write-svg';

const SVG_TYPE = 'image/svg+xml';

export default definePlugin({
  blocks: [saveSvgBlock, noBackgroundBlock],
  memory,
  start(api) {
    const service: ExportSvgService = {
      saveWhenHeard(fileName, runTime, hasBackground) {
        if (api.engine.isRendering() || api.time.isSkipped(runTime)) return;
        // Waiting until the run time is heard lets the stage show every line drawn before it.
        api.time.bookVisual(runTime, () => {
          const stage = api.services.get<StagePictureService>('stage.picture');
          const picture = stage.pictureNow();
          const svg = writeSvg(picture, (color) => stage.colorToCss(color), hasBackground);
          downloadFile(fileName, svg, SVG_TYPE);
        });
      },
    };
    api.services.provide('export-svg', service);
  },
  exporters: [
    {
      name: 'svg',
      label: 'export-svg.label',
      extension: 'svg',
      mimeType: SVG_TYPE,
      async run(_project, ctx) {
        const render = await ctx.render();
        const stage = ctx.api.services.get<StagePictureService>('stage.picture');
        return writeSvg(stage.pictureAfter(render.bookings), (color) => stage.colorToCss(color));
      },
    },
    // Saves the stage as it is, with no run: what live play drew, sensors and all, or a drawing kept from many Plays.
    {
      name: 'svg-now',
      label: 'export-svg.labelNow',
      extension: 'svg',
      mimeType: SVG_TYPE,
      run(_project, ctx) {
        const stage = ctx.api.services.get<StagePictureService>('stage.picture');
        const svg = writeSvg(stage.pictureNow(), (color) => stage.colorToCss(color));
        return Promise.resolve(svg);
      },
    },
  ],
});
