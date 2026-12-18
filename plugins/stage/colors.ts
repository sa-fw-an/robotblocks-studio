import type { ColorDefaults } from '@rbs/plugin-api';
import type { StageColor } from './services';

// The default colour for the palette, the light theme's graphics blue, and the stage's backdrop when it follows
// the app's look. Each theme has its own table; Dark gives the backdrop a dark colour.
export default {
  stage: '#92A9FF',
  backdrop: '#FFFFFF',
} satisfies ColorDefaults;

// The grid on the stage: light grey lines, darker grey axes.
export const GRID_LINE_COLOR: StageColor = { hue: 0, shade: 80, grey: 0 };
export const AXIS_COLOR: StageColor = { hue: 0, shade: 50, grey: 0 };
