import { defineBlock } from '@rbs/plugin-api';

// A click opens the Oscilloscope.
export default defineBlock({
  name: 'oscilloscope',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'scope',
});
