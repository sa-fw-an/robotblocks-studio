import { defineBlock } from '@rbs/plugin-api';

// A click opens the Status tool.
export default defineBlock({
  name: 'status',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'table',
});
