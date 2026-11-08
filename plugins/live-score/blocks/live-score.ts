import { defineBlock } from '@rbs/plugin-api';

// A click opens the Live score.
export default defineBlock({
  name: 'live-score',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'score',
});
