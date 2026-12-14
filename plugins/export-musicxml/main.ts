import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { writeMusicXml } from './write-musicxml';

// A program with `forever` is cut here. A text file stays small, so it may be as long as a MIDI file may.
const LONGEST_SECONDS = 600;

export default definePlugin({
  exporters: [
    {
      name: 'musicxml',
      label: 'export-musicxml.label',
      extension: 'musicxml',
      mimeType: 'application/vnd.recordare.musicxml+xml',
      async run(project, ctx) {
        const render = await ctx.render({ maxTime: LONGEST_SECONDS });
        const scoreService = ctx.api.services.get<ScoreService>('score');
        return writeMusicXml(scoreService.read(project, render), scoreService.meterNumbers);
      },
    },
  ],
});
