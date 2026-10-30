import { defineBlock } from '@rbs/plugin-api';
import { INSTRUMENT_SLOT } from '../block-slots';

// An instrument name as a plain value block: it shows only its instrument (04 §4.4).
export default defineBlock({
  name: 'fixed-instrument',
  palette: 'tone',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: INSTRUMENT_SLOT },
  run: (_ctx, { value }) => value,
});
