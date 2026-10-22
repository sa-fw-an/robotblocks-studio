import { defineBlock } from '@rbs/plugin-api';

// A click opens the Oscilloscope (04 §11.4).
export default defineBlock({
  name: 'oscilloscope',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'scope',
});
