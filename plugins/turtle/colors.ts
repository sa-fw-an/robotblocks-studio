import type { ColorDefaults } from '@rbs/plugin-api';

// The default colour for each palette, from v3's light theme. Each theme has its own table (04 §9).
export default {
  graphics: '#92A9FF',
  pen: '#92A9FF',
} satisfies ColorDefaults;

// The turtle picture. The shell takes the colour of its turtle number, like v3; skin stays the same (11 §5.3).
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
