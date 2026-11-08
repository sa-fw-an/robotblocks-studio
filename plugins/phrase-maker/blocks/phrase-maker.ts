import { defineBlock } from '@rbs/plugin-api';

// A click opens the grid, set up by the pitch, drum and rhythm blocks in its mouth.
export default defineBlock({
  name: 'phrase-maker',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'grid',
});
