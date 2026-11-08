import { defineBlock } from '@rbs/plugin-api';

// A click opens the Pitch-Drum Matrix; the pitch and play-drum blocks inside are its rows and columns.
export default defineBlock({
  name: 'pitch-drum-matrix',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'matrix',
});
