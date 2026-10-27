import { defineBlock } from '@rbs/plugin-api';

// A click opens the Temperament tool; a `set-temperament` block inside picks what it shows (04 §11.4).
export default defineBlock({
  name: 'temperament',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'tuning',
});
