import { definePlugin } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import { paintPng } from './paint-png';

export default definePlugin({
  exporters: [
    {
      name: 'png',
      label: 'export-png.label',
      extension: 'png',
      mimeType: 'image/png',
      async run(_project, ctx) {
        const render = await ctx.render();
        return paintPng(
          ctx.api.services.get<StagePictureService>('stage.picture'),
          render.bookings,
        );
      },
    },
  ],
});
