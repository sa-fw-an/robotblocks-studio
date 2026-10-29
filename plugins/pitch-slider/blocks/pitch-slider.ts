import { defineBlock } from '@rbs/plugin-api';

// A click opens the Pitch Slider, with a slider for each hertz block inside (04 §11.4).
export default defineBlock({
  name: 'pitch-slider',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'slider',
});
