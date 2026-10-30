import type { ColorDefaults } from '@rbs/plugin-api';
import type { StageColor } from '../stage/services';

// The default colour of the Media palette, like the Stage palette. Each theme has its own table (04 §9).
export default {
  media: '#92A9FF',
} satisfies ColorDefaults;

// Shown text is black, in the stage's hue, shade and grey numbers, as the stage reads colours (11 §5.2).
export const TEXT_COLOR: StageColor = { hue: 0, shade: 0, grey: 0 };
