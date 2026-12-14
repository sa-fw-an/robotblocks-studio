import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { writeLilypond } from './write-lilypond';

// A program with `forever` is cut here. A text file stays small, so it may be as long as a MIDI file may.
const LONGEST_SECONDS = 600;

export default definePlugin({
  exporters: [
    {
      name: 'lilypond',
      label: 'export-lilypond.label',
      extension: 'ly',
      mimeType: 'text/x-lilypond',
      async run(project, ctx) {
        const render = await ctx.render({ maxTime: LONGEST_SECONDS });
        const scoreService = ctx.api.services.get<ScoreService>('score');
        return writeLilypond(scoreService.read(project, render), scoreService.meterNumbers);
      },
    },
  ],
});
