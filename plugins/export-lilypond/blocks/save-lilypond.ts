import { defineBlock, downloadFile } from '@rbs/plugin-api';
import type { ScoreService } from '../../score/services';
import { readLilypondOptions } from '../lilypond-settings';
import { writeLilypond } from '../write-lilypond';

export default defineBlock({
  name: 'save-lilypond',
  palette: 'logic.extras',
  shape: 'command',
  slots: { file: { type: 'text', default: 'music.ly', rules: { notEmpty: true } } },
  run(ctx, { file }) {
    const scoreService = ctx.service<ScoreService>('score');
    const options = readLilypondOptions({ read: (setting) => ctx.setting(setting) });
    scoreService.readWhenHeard(ctx.now(), (score) => {
      const text = writeLilypond(score, scoreService.meterNumbers, options);
      downloadFile(file, text, 'text/x-lilypond');
    });
  },
});
