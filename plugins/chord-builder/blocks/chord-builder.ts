import { defineBlock } from '@rbs/plugin-api';

// A click opens the Chord builder with this many bars; a `set-key` block inside picks the key it starts in.
export default defineBlock({
  name: 'chord-builder',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'builder',
  slots: { bars: { type: 'number', default: 4, rules: { whole: true, min: 1, max: 16 } } },
});
