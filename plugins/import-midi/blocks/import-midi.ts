import { defineBlock } from '@rbs/plugin-api';

// A click opens MIDI Import (04 §11.4). It reads nothing from its mouth.
export default defineBlock({
  name: 'import-midi',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'import',
});
