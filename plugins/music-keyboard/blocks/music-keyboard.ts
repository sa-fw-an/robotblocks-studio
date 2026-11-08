import { defineBlock } from '@rbs/plugin-api';

// A click opens the Music Keyboard.
export default defineBlock({
  name: 'music-keyboard',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'keys',
});
