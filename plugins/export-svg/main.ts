import { definePlugin } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import { writeSvg } from './write-svg';

export default definePlugin({
  exporters: [
    {
      name: 'svg',
      label: 'export-svg.label',
      extension: 'svg',
      mimeType: 'image/svg+xml',
      async run(_project, ctx) {
        const render = await ctx.render();
        const stage = ctx.api.services.get<StagePictureService>('stage.picture');
        return writeSvg(stage.pictureAfter(render.bookings), (color) => stage.colorToCss(color));
      },
    },
  ],
});
