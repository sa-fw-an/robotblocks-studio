import { defineBlock } from '@rbs/plugin-api';
import type { WebLinksService } from '../services';

export default defineBlock({
  name: 'link-input',
  palette: 'links',
  shape: 'value',
  gives: 'number',
  run(ctx) {
    const input = ctx.service<WebLinksService>('web-links').linkInput();
    return input ?? ctx.fail('noLinkInput');
  },
});
