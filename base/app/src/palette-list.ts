import type { Kernel, Registry } from '@rbs/kernel';
import type { PaletteDefinition } from '@rbs/plugin-api';
import type { FindText } from './find-text';

/** A palette as the palette bar shows it: its words, colour name, icon name and its blocks' full names, in order (08 §5). */
export type PaletteLook = {
  fullName: string;
  title: string;
  colorName: string;
  icon: string | undefined;
  blocks: string[];
};

/** One plugin's palettes, under the plugin's title, like Logic (08 §5). */
export type PaletteGroup = { plugin: string; title: string; palettes: PaletteLook[] };

/** Whether a block shows on its palette, by full name. A preset can hide blocks that still load and run (03 §10.2). */
type IsBlockShown = (fullName: string) => boolean;

type PaletteParts = { registry: Registry; findText: FindText; isShown: IsBlockShown };

/** The full name of the palette a block sits in: its own plugin's, by short name, or one of its needs', by full name, like `tools.tools` (03 §5). */
export function paletteOfBlock(blockFullName: string, palette: string): string {
  if (palette.includes('.')) return palette;
  return `${blockFullName.slice(0, blockFullName.indexOf('.'))}.${palette}`;
}

// In load order, so the palette's own blocks come first, then those other plugins add to it.
function listBlocksIn(parts: PaletteParts, paletteFullName: string): string[] {
  return [...parts.registry.blocks]
    .filter(([fullName, block]) => paletteOfBlock(fullName, block.palette) === paletteFullName)
    .map(([fullName]) => fullName)
    .filter(parts.isShown);
}

function lookAtPalette(
  parts: PaletteParts,
  plugin: string,
  palette: PaletteDefinition,
): PaletteLook {
  return {
    fullName: `${plugin}.${palette.name}`,
    title: parts.findText(`${plugin}.palettes.${palette.name}`),
    colorName: `${plugin}.${palette.color}`,
    icon: palette.icon,
    blocks: listBlocksIn(parts, `${plugin}.${palette.name}`),
  };
}

function listPluginPalettes(parts: PaletteParts, plugin: string): PaletteLook[] {
  return [...parts.registry.palettes]
    .filter(([fullName]) => fullName.startsWith(`${plugin}.`))
    .map(([, palette]) => lookAtPalette(parts, plugin, palette))
    .filter((palette) => palette.blocks.length > 0);
}

/** Every palette with shown blocks, grouped by plugin in load order. A palette with none isn't shown (03 §10.2, 08 §5). */
export function listPalettes(
  kernel: Pick<Kernel, 'registry' | 'plugins'>,
  findText: FindText,
  isShown: IsBlockShown,
): PaletteGroup[] {
  const parts = { registry: kernel.registry, findText, isShown };
  return kernel.plugins
    .map(({ info }) => ({
      plugin: info.name,
      title: findText(info.title),
      palettes: listPluginPalettes(parts, info.name),
    }))
    .filter((group) => group.palettes.length > 0);
}
