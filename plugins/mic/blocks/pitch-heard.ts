import { defineBlock } from '@rbs/plugin-api';
import type { SoundMicService } from '../../sound/services';

export default defineBlock({
  name: 'pitch-heard',
  palette: 'mic',
  shape: 'value',
  gives: 'number',
  // In Hz, rounded like v3's pitch block shows it; 0 while the microphone hears nothing.
  run(ctx) {
    return Math.round(ctx.service<SoundMicService>('sound.mic').read().hz);
  },
});
