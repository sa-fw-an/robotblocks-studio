import { definePlugin } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import saveMusicXmlBlock from './blocks/save-musicxml';
import { writeMusicXml } from './write-musicxml';

export default definePlugin({
  blocks: [saveMusicXmlBlock],
  exporters: [
    {
      name: 'musicxml',
      label: 'export-musicxml.label',
      extension: 'musicxml',
      mimeType: 'application/vnd.recordare.musicxml+xml',
      async run(project, ctx) {
        const scoreService = ctx.api.services.get<ScoreService>('score');
        const score = await scoreService.read(project, ctx, 'shared');
        return score === undefined ? undefined : writeMusicXml(score, scoreService.meterNumbers);
      },
    },
  ],
});
