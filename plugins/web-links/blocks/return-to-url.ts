import { defineBlock } from '@rbs/plugin-api';
import type { WebLinksService } from '../services';

export default defineBlock({
  name: 'return-to-url',
  palette: 'links',
  shape: 'command',
  slots: { value: { type: 'anything', default: 100 } },
  run(ctx, { value }) {
    if (!ctx.service<WebLinksService>('web-links').returnValue(value)) ctx.fail('noReturnAddress');
  },
});
