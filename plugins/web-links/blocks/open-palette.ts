import { defineBlock } from '@rbs/plugin-api';
import type { WebLinksService } from '../services';

export default defineBlock({
  name: 'open-palette',
  palette: 'links',
  shape: 'command',
  slots: { palette: { type: 'text', default: 'rhythm', rules: { notEmpty: true } } },
  run(ctx, { palette }) {
    if (!ctx.service<WebLinksService>('web-links').showPalette(palette)) {
      ctx.fail('unknownPalette', { name: palette });
    }
  },
});
