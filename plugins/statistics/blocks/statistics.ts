import { defineBlock } from '@rbs/plugin-api';

// A click opens the Statistics tool.
export default defineBlock({
  name: 'statistics',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'statistics',
});
