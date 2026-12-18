import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'pi',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  run: () => Math.PI,
});
