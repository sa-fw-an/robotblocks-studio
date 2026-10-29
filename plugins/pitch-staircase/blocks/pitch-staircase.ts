import { defineBlock } from '@rbs/plugin-api';

// A click opens the Pitch Staircase, with a stair for each pitch or hertz block inside (04 §11.4).
export default defineBlock({
  name: 'pitch-staircase',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'staircase',
});
