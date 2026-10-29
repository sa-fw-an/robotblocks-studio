import { defineBlock } from '@rbs/plugin-api';

// v3's `arpeggiomatrix`: a click opens the grid, with this many steps, played on the notes inside (04 §11.4).
export default defineBlock({
  name: 'arpeggio',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'arpeggio',
  slots: { columns: { type: 'number', default: 4, rules: { whole: true, min: 2, max: 20 } } },
});
