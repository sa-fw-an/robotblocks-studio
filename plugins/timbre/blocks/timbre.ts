import { defineBlock } from '@rbs/plugin-api';

// A click opens the Timbre tool. The blocks inside design an instrument, played by `set instrument` (11 §6.1).
export default defineBlock({
  name: 'timbre',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'timbre',
  slots: { name: { type: 'text', default: 'custom', rules: { notEmpty: true } } },
});
