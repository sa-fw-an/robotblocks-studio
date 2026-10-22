import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'interval-number',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  // The steps of the innermost `scalar-interval` around this block, or 0 outside one.
  run: (ctx) => ctx.memory(musicMemory).intervals.at(-1) ?? 0,
});
