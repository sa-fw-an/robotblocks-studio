import type { Kernel, Registry } from '@rbs/kernel';
import type { PaletteDefinition } from '@rbs/plugin-api';
import type { FindText } from './find-text';

/** A palette as the palette bar shows it: its words, its colour name and its blocks' full names, in order (08 §5). */
export type PaletteLook = { fullName: string; title: string; colorName: string; blocks: string[] };

/** One plugin's palettes, under the plugin's title, like Logic (08 §5). */
export type PaletteGroup = { plugin: string; title: string; palettes: PaletteLook[] };

function listBlocksIn(registry: Registry, plugin: string, palette: string): string[] {
  return [...registry.blocks]
    .filter(([fullName, block]) => fullName.startsWith(`${plugin}.`) && block.palette === palette)
    .map(([fullName]) => fullName);
}

function lookAtPalette(
  registry: Registry,
  findText: FindText,
  plugin: string,
  palette: PaletteDefinition,
): PaletteLook {
  return {
    fullName: `${plugin}.${palette.name}`,
    title: findText(`${plugin}.palettes.${palette.name}`),
    colorName: `${plugin}.${palette.color}`,
    blocks: listBlocksIn(registry, plugin, palette.name),
  };
}

function listPluginPalettes(registry: Registry, findText: FindText, plugin: string): PaletteLook[] {
  return [...registry.palettes]
    .filter(([fullName]) => fullName.startsWith(`${plugin}.`))
    .map(([, palette]) => lookAtPalette(registry, findText, plugin, palette))
    .filter((palette) => palette.blocks.length > 0);
}

/** Every palette with blocks, grouped by plugin in load order. A palette with no blocks isn't shown (08 §5). */
export function listPalettes(
  kernel: Pick<Kernel, 'registry' | 'plugins'>,
  findText: FindText,
): PaletteGroup[] {
  return kernel.plugins
    .map(({ info }) => ({
      plugin: info.name,
      title: findText(info.title),
      palettes: listPluginPalettes(kernel.registry, findText, info.name),
    }))
    .filter((group) => group.palettes.length > 0);
}
