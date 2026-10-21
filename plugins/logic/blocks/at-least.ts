import { defineBlock } from '@rbs/plugin-api';
import { TWO_NUMBERS } from '../slot-pairs';

export default defineBlock({
  name: 'at-least',
  palette: 'boolean',
  shape: 'yes-no',
  slots: TWO_NUMBERS,
  run: (_ctx, { left, right }) => left >= right,
});
