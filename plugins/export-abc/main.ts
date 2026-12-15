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
        const scoreService = ctx.api.services.get<ScoreService>('score');
        const score = await scoreService.read(project, ctx);
        return score === undefined ? undefined : writeAbc(score, scoreService.meterNumbers);
      },
    },
  ],
});
