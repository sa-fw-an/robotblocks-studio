import { defineBlock } from '@rbs/plugin-api';

// A click opens the Sampler tool, which edits the sample-instrument block inside (11 §6.1).
export default defineBlock({
  name: 'sampler',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'sampler',
});
