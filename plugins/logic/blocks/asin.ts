import { defineBlock } from '@rbs/plugin-api';
import { angleFromRatio } from '../angle-from-ratio';

export default defineBlock({
  name: 'asin',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 0 } },
  run: (ctx, { value }) => angleFromRatio(ctx, value, Math.asin),
});
