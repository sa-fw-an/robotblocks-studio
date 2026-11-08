import { defineBlock } from '@rbs/plugin-api';

// A click opens the Mode wheel; a `set-key` block inside picks the mode it starts from.
export default defineBlock({
  name: 'mode-wheel',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'wheel',
});
