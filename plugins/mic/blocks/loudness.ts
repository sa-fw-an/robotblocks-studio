import { defineBlock } from '@rbs/plugin-api';
import type { SoundMicService } from '../../sound/services';

export default defineBlock({
  name: 'loudness',
  palette: 'mic',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    return ctx.service<SoundMicService>('sound.mic').read().loudness;
  },
});
