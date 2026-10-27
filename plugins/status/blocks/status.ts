import { defineBlock } from '@rbs/plugin-api';

// A click opens the Status tool (04 §11.4).
export default defineBlock({
  name: 'status',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'table',
});
