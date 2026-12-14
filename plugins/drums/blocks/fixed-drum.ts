import { defineBlock } from '@rbs/plugin-api';
import { DRUM_SLOT } from '../kit';

// The drum name block, a plain value block: it shows only its drum.
export default defineBlock({
  name: 'fixed-drum',
  palette: 'drum',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: DRUM_SLOT },
  run: (_ctx, { value }) => value,
});
