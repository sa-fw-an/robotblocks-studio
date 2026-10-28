import { defineBlock } from '@rbs/plugin-api';

// A plain value block for a colour, with the colour picker (04 §4.4).
export default defineBlock({
  name: 'fixed-color',
  palette: 'stage',
  shape: 'value',
  gives: 'stage.color',
  plain: true,
  slots: { value: { type: 'stage.color', default: 70 } },
  run: (_ctx, { value }) => value,
});
