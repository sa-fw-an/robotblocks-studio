import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';

// Each tool plugin puts its tool block on this palette, as `tools.tools` (11 §6.1).
export default definePlugin({
  palettes: [{ name: 'tools', color: 'tools' }],
  colors,
});
