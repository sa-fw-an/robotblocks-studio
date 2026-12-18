import type { BlocksApi } from '@rbs/plugin-api';

// Older projects name two palettes differently: their widgets are our tools, their mouse is ensemble.
const OLD_NAMES: Readonly<Record<string, string>> = { widgets: 'tools', mouse: 'ensemble' };

// A block's palette by full name: its own plugin's, unless it names another plugin's palette.
function fullPaletteName(blockName: string, palette: string): string {
  if (palette.includes('.')) return palette;
  const plugin = blockName.slice(0, blockName.indexOf('.'));
  return `${plugin}.${palette}`;
}

/** The full name of the palette `text` names, like `music.rhythm` for `Rhythm`, among the palettes
 * that hold a block now, the first in load order; undefined when none has that name. */
export function findPalette(
  text: string,
  blocks: ReturnType<BlocksApi['list']>,
): string | undefined {
  const wanted = text.trim().toLowerCase();
  const shortName = OLD_NAMES[wanted] ?? wanted;
  const palettes = blocks.map((block) => fullPaletteName(block.name, block.definition.palette));
  return palettes.find(
    (palette) => palette.toLowerCase() === wanted || palette.split('.')[1] === shortName,
  );
}
