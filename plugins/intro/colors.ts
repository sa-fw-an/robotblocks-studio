// The film keeps its own colours in every theme, so a first visit looks the same for everyone.

/** A block colour as the app's Light theme has it: its fill and its darker outline. */
export type BlockPair = { fill: string; stroke: string };

/** The Light theme's Soft block colours, by the app's colour names. A test checks they match the theme file. */
export const SOFT_BLOCKS = {
  'logic.flow': { fill: '#E5B289', stroke: '#A97245' },
  'logic.action': { fill: '#EED581', stroke: '#B1942B' },
  'logic.number': { fill: '#F89FBA', stroke: '#BC5D7C' },
  'logic.boolean': { fill: '#DBA7EC', stroke: '#9F66B1' },
  'music.pitch': { fill: '#A7D48A', stroke: '#659642' },
  'music.tone': { fill: '#8DDDDD', stroke: '#3D9FA0' },
  'drums.drum': { fill: '#8DDDDD', stroke: '#3D9FA0' },
  'turtle.pen': { fill: '#ABBBF1', stroke: '#6D7DB7' },
  'turtle.graphics': { fill: '#ABBBF1', stroke: '#6D7DB7' },
} satisfies Record<string, BlockPair>;

/** The Light theme's Classic block colours, by the app's colour names. A test checks they match the theme file. */
export const CLASSIC_BLOCKS = {
  'logic.flow': { fill: '#D98A43', stroke: '#B7651A' },
  'logic.action': { fill: '#F3C800', stroke: '#DAAF30' },
  'logic.boxes': { fill: '#FFB900', stroke: '#D18600' },
  'logic.number': { fill: '#FF6EA1', stroke: '#FF2C76' },
  'logic.boolean': { fill: '#D97DF5', stroke: '#B653D3' },
  'music.rhythm': { fill: '#FF8700', stroke: '#E86B0E' },
  'music.pitch': { fill: '#7CD622', stroke: '#57AD02' },
  'music.tone': { fill: '#3EDCDD', stroke: '#1DBCBD' },
  'drums.drum': { fill: '#3EDCDD', stroke: '#1DBCBD' },
  'turtle.pen': { fill: '#92A9FF', stroke: '#5370DC' },
} satisfies Record<string, BlockPair>;

/** The dark edge round a letter of the page's own title: its colour mixed with black. */
export const letterEdge = (fill: string): string => `color-mix(in srgb, ${fill} 55%, black)`;

/** The Light theme's colour of words on blocks. */
export const BLOCK_WORDS = '#282828';

/** The turtle plugin's turtle picture colours: its first shell colour, skin, ink and eye shine. */
export const TURTLE = { shell: '#ed001d', skin: '#A3D69B', ink: '#262A33', shine: '#FFFFFF' };

/** The app icon's colours, from its icon file, with a darker edge for each raised part. */
export const ICON = {
  square: { fill: '#5257D8', stroke: '#3c40b0' },
  start: { fill: '#FFC23D', stroke: '#d99a12' },
  play: { fill: '#7CD622', stroke: '#57ad02' },
  white: { fill: '#FFFFFF', stroke: '#c9cbe6' },
} satisfies Record<string, BlockPair>;

/** The page around the film: black letterbox bars, white words, and the dark ink of the title's line. */
export const FILM_PAGE = { bars: '#000000', words: '#FFFFFF', ink: '#1d1b2a' };

/** The ground: deep and sunny greens, a little dry grass, and mud by the lake. */
export const GROUND = {
  deep: '#3f6b2f',
  meadow: '#5a8a36',
  sunny: '#86a84a',
  dry: '#9b9a55',
  mud: '#6a5e42',
};

/** The lights as the film starts: a low sun, the moon, the sky's soft light, a front fill and a cool rim. */
export const LIGHTS = {
  sun: '#ffb07a',
  moon: '#9fb3ff',
  skyAbove: '#4a5680',
  skyBelow: '#3a3326',
  fill: '#ffe9d6',
  rim: '#b4c8ff',
  turtleKey: '#ffd2a1',
};

/** How the air changes from night to dusk to day: the fog, the sun, the sky light, and the clouds' sunlit and
    shaded sides. Dusk fog is a light, cool-warm grey, so far land fades into the sky without going muddy. */
export const AIR = {
  fogNight: '#3e4a6c',
  fogDusk: '#c9bcb8',
  fogDay: '#d5dde6',
  sunLow: '#ff9f68',
  sunHigh: '#fff1dc',
  skyNight: '#7d8fc4',
  skyDay: '#bcd4ee',
  cloudNight: '#6c7594',
  cloudDusk: '#ffe1cc',
  cloudDay: '#fffaf2',
  cloudShadeNight: '#262c40',
  cloudShadeDusk: '#aaa2b3',
  cloudShadeDay: '#b8c3d3',
};

/** The haze band on the horizon: clear at the top, pale white below. */
export const HAZE_STOPS = [
  'rgba(255,255,255,0)',
  'rgba(255,255,255,0.55)',
  'rgba(255,255,255,0.8)',
];

/** The mountains: meadow and forest low down, rock where it is steep, snow on top. */
export const MOUNTAIN = {
  rock: '#6d6c6a',
  darkRock: '#4f5157',
  forest: '#34502f',
  meadow: '#5d7a43',
  snow: '#f1f3f6',
};

/** Grass blade colours, mixed through the field. */
export const GRASS_TINTS = ['#4f7f34', '#5f8f3a', '#6f9a3e', '#7da347', '#587f3a', '#8aa94c'];

/** Wildflowers: the white petals and yellow middle painted once, then tinted. */
export const FLOWER = {
  petals: '#ffffff',
  middle: '#f2c230',
  tints: ['#ffffff', '#ffe9a8', '#f5b6d0', '#c9b6f2', '#ffd0a6'],
};

/** Trees: bark, broad leaves and pine needles. */
export const TREE = { bark: '#6a4a33', leaf: '#4a7d36', needle: '#2f5a33' };

/** The town's walls, roofs and the small parts of each house. */
export const TOWN = {
  walls: ['#ece0c8', '#dccbaa', '#e9d6ca', '#d3dbd4', '#e8d2ab', '#e3d9c6'],
  roofs: ['#8f4d3d', '#6f5046', '#57626f', '#7d4136', '#995a45'],
  stoneBase: '#8d877c',
  chimney: '#8a6a58',
  glass: '#2a2f3a',
  windowLight: '#ffb45e',
  door: '#5a3d2c',
};

/** The lake: its deep colour, and the white of the sun's glint before the film tints it. */
export const WATER = { deep: '#1f3a44', glint: '#ffffff' };
