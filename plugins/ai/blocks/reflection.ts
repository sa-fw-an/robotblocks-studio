import { defineBlock } from '@rbs/plugin-api';

// A click opens Ask in its Reflection mode.
export default defineBlock({
  name: 'reflection',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'ask',
});
