import { defineBlock, downloadFile } from '@rbs/plugin-api';
import type { ScoreService } from '../../score/services';
import { writeMusicXml } from '../write-musicxml';

export default defineBlock({
  name: 'save-musicxml',
  palette: 'logic.extras',
  shape: 'command',
  slots: { file: { type: 'text', default: 'music.musicxml', rules: { notEmpty: true } } },
  run(ctx, { file }) {
    const scoreService = ctx.service<ScoreService>('score');
    scoreService.readWhenHeard(
      ctx.now(),
      (score) => {
        const text = writeMusicXml(score, scoreService.meterNumbers);
        downloadFile(file, text, 'application/vnd.recordare.musicxml+xml');
      },
      'shared',
    );
  },
});
