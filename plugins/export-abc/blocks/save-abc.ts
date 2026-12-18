import { defineBlock, downloadFile } from '@rbs/plugin-api';
import type { ScoreService } from '../../score/services';
import { writeAbc } from '../write-abc';

export default defineBlock({
  name: 'save-abc',
  palette: 'logic.extras',
  shape: 'command',
  slots: { file: { type: 'text', default: 'music.abc', rules: { notEmpty: true } } },
  run(ctx, { file }) {
    const scoreService = ctx.service<ScoreService>('score');
    scoreService.readWhenHeard(ctx.now(), (score) => {
      downloadFile(file, writeAbc(score, scoreService.meterNumbers), 'text/vnd.abc');
    });
  },
});
