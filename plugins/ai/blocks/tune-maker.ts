import { defineBlock } from '@rbs/plugin-api';

// A click opens the AI Tune Maker.
export default defineBlock({
  name: 'tune-maker',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'tune-maker',
});
