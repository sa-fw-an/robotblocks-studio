import { defineBlock } from '@rbs/plugin-api';
import type { WebLinksService } from '../services';

export default defineBlock({
  name: 'open-project',
  palette: 'links',
  shape: 'command',
  slots: { address: { type: 'text', default: '/?id=', rules: { notEmpty: true } } },
  run(ctx, { address }) {
    if (!ctx.service<WebLinksService>('web-links').openPage(address)) ctx.fail('otherSite');
  },
});
