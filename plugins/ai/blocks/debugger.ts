import { defineBlock } from '@rbs/plugin-api';

// A click opens the AI Debugger.
export default defineBlock({
  name: 'debugger',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'debugger',
});
