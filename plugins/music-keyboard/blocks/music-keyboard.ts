import { defineBlock } from '@rbs/plugin-api';

// A click opens the Music Keyboard (04 §11.4).
export default defineBlock({
  name: 'music-keyboard',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'keys',
});
