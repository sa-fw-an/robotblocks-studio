import type { ColorDefaults } from '@rbs/plugin-api';

// The default colour for each palette, from v3's light theme. Each theme has its own table (04 §9).
export default {
  flow: '#D98A43',
  action: '#F3C800',
  boxes: '#FFB900',
  number: '#FF6EA1',
  boolean: '#D97DF5',
  extras: '#C4C4C4',
} satisfies ColorDefaults;
