import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import saveLilypondBlock from './blocks/save-lilypond';
import { lilypondFileName, lilypondSettings, readLilypondOptions } from './lilypond-settings';
import { writeLilypond } from './write-lilypond';

export default definePlugin({
  blocks: [saveLilypondBlock],
  settings: lilypondSettings,
  exporters: [
    {
      name: 'lilypond',
      label: 'export-lilypond.label',
      extension: 'ly',
      mimeType: 'text/x-lilypond',
      fileName: (project, ctx) => lilypondFileName(ctx.api.settings, project),
      async run(project, ctx) {
        const scoreService = ctx.api.services.get<ScoreService>('score');
        const score = await scoreService.read(project, ctx);
        if (score === undefined) return undefined;
        return writeLilypond(
          score,
          scoreService.meterNumbers,
          readLilypondOptions(ctx.api.settings),
        );
      },
    },
  ],
});
