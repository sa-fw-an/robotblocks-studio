import { definePlugin } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import { paintPng, paintPngNow } from './paint-png';

export default definePlugin({
  exporters: [
    {
      name: 'png',
      label: 'export-png.label',
      extension: 'png',
      mimeType: 'image/png',
      async run(_project, ctx) {
        const render = await ctx.render();
        return paintPng(ctx.api.services.get<StagePictureService>('stage.picture'), render);
      },
    },
    // Saves the stage as it is, with no run: what live play drew, sensors and all, or a drawing kept from many Plays.
    {
      name: 'png-now',
      label: 'export-png.labelNow',
      extension: 'png',
      mimeType: 'image/png',
      run: (_project, ctx) =>
        paintPngNow(ctx.api.services.get<StagePictureService>('stage.picture')),
    },
  ],
});
