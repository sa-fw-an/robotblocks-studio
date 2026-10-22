import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { writeLilypond } from './write-lilypond';

export default definePlugin({
  exporters: [
    {
      name: 'lilypond',
      label: 'export-lilypond.label',
      extension: 'ly',
      mimeType: 'text/x-lilypond',
      async run(project, ctx) {
        const render = await ctx.render();
        return writeLilypond(ctx.api.services.get<ScoreService>('score').read(project, render));
      },
    },
  ],
});
