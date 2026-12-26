import { defineBlock } from '@rbs/plugin-api';

// A click opens the Play along tool.
export default defineBlock({
  name: 'play-along',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'play-along',
});
