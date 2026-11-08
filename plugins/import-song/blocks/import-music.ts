import { defineBlock } from '@rbs/plugin-api';

// A click opens Import Music. It reads nothing from its mouth.
export default defineBlock({
  name: 'import-music',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'import',
});
