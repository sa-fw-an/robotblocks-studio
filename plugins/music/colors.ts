import type { ColorDefaults } from '@rbs/plugin-api';
import type { StageColor } from '../stage/services';

// The default colour for each palette, from v3's light theme. Each theme has its own table (04 §9).
export default {
  rhythm: '#FF8700',
  meter: '#FE994F',
  pitch: '#7CD622',
  intervals: '#7CD622',
  tone: '#3EDCDD',
  ornament: '#3EDCDD',
  volume: '#3EDCDD',
} satisfies ColorDefaults;

// Staff grids are part of the drawing, so they keep v3's colours in every theme (v3 js/artwork.js TREBLE).
export const STAFF_LINE_COLOR: StageColor = { hue: 0, shade: 23, grey: 0 };
export const STAFF_GUIDE_COLOR: StageColor = { hue: 0, shade: 90, grey: 0 };
export const STAFF_MARK_COLOR: StageColor = { hue: 0, shade: 0, grey: 0 };
export const STAFF_LABEL_BOX_COLOR: StageColor = { hue: 0, shade: 100, grey: 0 };
