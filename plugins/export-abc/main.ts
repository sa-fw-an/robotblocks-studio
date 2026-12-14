import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { writeAbc } from './write-abc';

// A program with `forever` is cut here. A text file stays small, so it may be as long as a MIDI file may.
const LONGEST_SECONDS = 600;

export default definePlugin({
  exporters: [
    {
      name: 'abc',
      label: 'export-abc.label',
      extension: 'abc',
      mimeType: 'text/vnd.abc',
      async run(project, ctx) {
        const render = await ctx.render({ maxTime: LONGEST_SECONDS });
        const scoreService = ctx.api.services.get<ScoreService>('score');
        return writeAbc(scoreService.read(project, render), scoreService.meterNumbers);
      },
    },
  ],
});
