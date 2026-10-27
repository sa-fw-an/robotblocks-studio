import { defineBlock } from '@rbs/plugin-api';

// v3's `matrix`: a click opens the grid, set up by the pitch, drum and rhythm blocks in its mouth (04 §11.4).
export default defineBlock({
  name: 'phrase-maker',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'grid',
});
