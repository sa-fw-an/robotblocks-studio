import type { Kernel, Registry } from '@rbs/kernel';
import type { PaletteDefinition } from '@rbs/plugin-api';
import type { FindText } from './find-text';

/** A palette as the palette bar shows it: its words, its colour name and its blocks' full names, in order (08 §5). */
export type PaletteLook = { fullName: string; title: string; colorName: string; blocks: string[] };

/** One plugin's palettes, under the plugin's title, like Logic (08 §5). */
export type PaletteGroup = { plugin: string; title: string; palettes: PaletteLook[] };

/** Whether a block shows on its palette, by full name. A preset can hide blocks that still load and run (03 §10.2). */
type IsBlockShown = (fullName: string) => boolean;

type PaletteParts = { registry: Registry; findText: FindText; isShown: IsBlockShown };

function listBlocksIn(parts: PaletteParts, plugin: string, palette: string): string[] {
  return [...parts.registry.blocks]
    .filter(([fullName, block]) => fullName.startsWith(`${plugin}.`) && block.palette === palette)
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
    blocks: listBlocksIn(parts, plugin, palette.name),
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
