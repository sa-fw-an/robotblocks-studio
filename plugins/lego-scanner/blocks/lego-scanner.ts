import { defineBlock } from '@rbs/plugin-api';

// A click opens the Lego Scanner (04 §11.4). It reads nothing from its mouth.
export default defineBlock({
  name: 'lego-scanner',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'scanner',
});
