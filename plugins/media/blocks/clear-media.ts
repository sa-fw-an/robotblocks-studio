import { defineBlock } from '@rbs/plugin-api';
import type { StageService } from '../../stage/services';
import memory from '../memory';

export default defineBlock({
  name: 'clear-media',
  palette: 'media',
  shape: 'command',
  // v3's erase media: takes off the pictures this thread's turtle showed. Shown text is part of the drawing.
  run(ctx) {
    const shared = ctx.sharedMemory(memory);
    const stage = ctx.service<StageService>('stage');
    for (const id of shared.shown[ctx.thread.stack] ?? []) stage.hideSprite(ctx.now(), id);
    shared.shown[ctx.thread.stack] = [];
  },
});
