import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { writeAbc } from './write-abc';

export default definePlugin({
  exporters: [
    {
      name: 'abc',
      label: 'export-abc.label',
      extension: 'abc',
      mimeType: 'text/vnd.abc',
      async run(project, ctx) {
        const render = await ctx.render();
        return writeAbc(ctx.api.services.get<ScoreService>('score').read(project, render));
      },
    },
  ],
});
