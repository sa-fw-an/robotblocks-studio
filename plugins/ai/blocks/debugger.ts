import { defineBlock } from '@rbs/plugin-api';

// A click opens Ask in its Helper mode.
export default defineBlock({
  name: 'debugger',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'ask',
});
