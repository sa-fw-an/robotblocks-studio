import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';
import type { ExportSvgService } from '../services';

export default defineBlock({
  name: 'save-svg',
  palette: 'logic.extras',
  shape: 'command',
  slots: { file: { type: 'text', default: 'drawing.svg', rules: { notEmpty: true } } },
  run(ctx, { file }) {
    const { hasBackground } = ctx.sharedMemory(memory);
    ctx.service<ExportSvgService>('export-svg').saveWhenHeard(file, ctx.now(), hasBackground);
  },
});
