import { defineBlock } from '@rbs/plugin-api';

// A click opens the Statistics tool (04 §11.4).
export default defineBlock({
  name: 'statistics',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'statistics',
});
