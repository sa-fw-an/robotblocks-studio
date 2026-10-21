import { defineBlock } from '@rbs/plugin-api';
import { TWO_YES_NOS } from '../slot-pairs';

export default defineBlock({
  name: 'xor',
  palette: 'boolean',
  shape: 'yes-no',
  slots: TWO_YES_NOS,
  run: (_ctx, { left, right }) => left !== right,
});
