import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'e',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  run: () => Math.E,
});
