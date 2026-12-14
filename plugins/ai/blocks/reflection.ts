import { defineBlock } from '@rbs/plugin-api';

// A click opens AI Reflection.
export default defineBlock({
  name: 'reflection',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'reflection',
});
