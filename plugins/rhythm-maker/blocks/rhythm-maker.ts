import { defineBlock } from '@rbs/plugin-api';

// A click opens the rulers, one for each set-drum block in its mouth (04 §11.4).
export default defineBlock({
  name: 'rhythm-maker',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'ruler',
});
