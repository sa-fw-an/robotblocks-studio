import { defineBlock } from '@rbs/plugin-api';
import { TWO_ANYTHINGS } from '../slot-pairs';
import { isSameValue } from '../values';

export default defineBlock({
  name: 'not-equal',
  palette: 'boolean',
  shape: 'yes-no',
  slots: TWO_ANYTHINGS,
  run: (_ctx, { left, right }) => !isSameValue(left, right),
});
