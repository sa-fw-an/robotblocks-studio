import { defineBlock } from '@rbs/plugin-api';

// A click opens the Lego Scanner. The pitch and drum blocks in its mouth are the rows of its grid.
export default defineBlock({
  name: 'lego-scanner',
  palette: 'tools.tools',
  shape: 'start',
  trigger: 'tool',
  tool: 'scanner',
});
