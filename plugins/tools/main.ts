import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';

// Only the palette: each tool plugin adds its own tool block to it (11 §6.1).
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools' }],
  colors,
});
