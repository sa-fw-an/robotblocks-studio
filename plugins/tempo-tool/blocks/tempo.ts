import { defineBlock } from '@rbs/plugin-api';

// A click opens the Tempo tool, with a metronome for each tempo block inside (04 §11.4).
export default defineBlock({
  name: 'tempo',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'tempo',
});
