import { defineBlock } from '@rbs/plugin-api';

// A click opens Ask in its Tune maker mode.
export default defineBlock({
  name: 'tune-maker',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'ask',
});
