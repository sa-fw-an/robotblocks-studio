import type { ColorDefaults } from '@rbs/plugin-api';

// The default colour for each palette, from the light theme. Each theme has its own table.
export default {
  graphics: '#92A9FF',
  pen: '#92A9FF',
} satisfies ColorDefaults;

// The turtle picture. The shell takes the colour of its turtle number; skin stays the same.
export const SHELL_COLORS = [
  '#ed001d',
  '#a34600',
  '#fb5f00',
  '#6cc600',
  '#00843c',
  '#008283',
  '#007ac9',
  '#005dff',
  '#b500e3',
  '#ec008a',
];
export const SKIN_COLOR = '#A3D69B';
export const INK_COLOR = '#262A33';
export const EYE_SHINE_COLOR = '#FFFFFF';
// The thin light edge round the turtle and the note mark. A white stage hides it; a dark one shows it.
export const PICTURE_EDGE_COLOR = '#FFFFFF';
