import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { tempoAt } from '../thread-state';

export default defineBlock({
  name: 'tempo',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // The tempo this thread plays at now, in quarter notes per minute (07 §7).
  run: (ctx) => tempoAt(ctx, settingsOf(ctx), ctx.memory(musicMemory), ctx.now()),
});
