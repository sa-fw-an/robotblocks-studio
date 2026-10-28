import { defineBlock } from '@rbs/plugin-api';

// v3's drum name block (DrumBlocks.js), a plain value block: it shows only its drum (04 §4.4).
export default defineBlock({
  name: 'fixed-drum',
  palette: 'drum',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: { type: 'drums.drum', default: 'kick', pickerOptions: { list: 'drums' } } },
  run: (_ctx, { value }) => value,
});
