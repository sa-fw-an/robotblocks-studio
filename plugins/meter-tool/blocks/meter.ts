import { defineBlock } from '@rbs/plugin-api';

// A click opens the Meter tool; a `set-meter` block inside gives the meter it starts with (04 §11.4).
export default defineBlock({
  name: 'meter',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'meter',
});
