import { listTemplateBlocks } from '@rbs/kernel';
import type { Kernel, Registry } from '@rbs/kernel';
import type { PaletteDefinition, TemplateDefinition } from '@rbs/plugin-api';
import type { FindText } from './find-text';

/** One row of a palette: a block, or a template that drops in a small ready-made stack (04 §11.2), by full name. */
export type PaletteEntry = { kind: 'block' | 'template'; fullName: string };

/** A palette as the palette bar shows it: its words, colour name, icon name and its entries, in order (08 §5). */
export type PaletteLook = {
  fullName: string;
  title: string;
  colorName: string;
  icon: string | undefined;
  entries: PaletteEntry[];
};

/** One plugin's palettes, under the plugin's title, like Logic (08 §5). */
export type PaletteGroup = { plugin: string; title: string; palettes: PaletteLook[] };

/** Whether a block shows on its palette, by full name. A preset can hide blocks that still load and run (03 §10.2). */
type IsBlockShown = (fullName: string) => boolean;

type PaletteParts = { registry: Registry; findText: FindText; isShown: IsBlockShown };

type NamedTemplate = [fullName: string, template: TemplateDefinition];

/** The full name of the palette a block sits in: its own plugin's, by short name, or one of its needs', by full name, like `tools.tools` (03 §5). */
export function paletteOfBlock(blockFullName: string, palette: string): string {
  if (palette.includes('.')) return palette;
  return `${blockFullName.slice(0, blockFullName.indexOf('.'))}.${palette}`;
}

/** The text key of a template's words, like `logic.templates.switch` for `logic.switch` (04 §11.2). */
export function templateTextKey(templateFullName: string): string {
  const dot = templateFullName.indexOf('.');
  return `${templateFullName.slice(0, dot)}.templates.${templateFullName.slice(dot + 1)}`;
}

// In load order, so the palette's own blocks come first, then those other plugins add to it.
function listBlocksIn(parts: PaletteParts, paletteFullName: string): string[] {
  return [...parts.registry.blocks]
    .filter(([fullName, block]) => paletteOfBlock(fullName, block.palette) === paletteFullName)
    .map(([fullName]) => fullName)
    .filter(parts.isShown);
}

// A template shows only while every block it uses is on and shown (04 §11.2).
function isTemplateShown(parts: PaletteParts, template: TemplateDefinition): boolean {
  return listTemplateBlocks(template.block).every(
    (block) => parts.registry.blocks.has(block.name) && parts.isShown(block.name),
  );
}

function listTemplatesIn(parts: PaletteParts, paletteFullName: string): NamedTemplate[] {
  return [...parts.registry.templates]
    .filter(
      ([fullName, template]) => paletteOfBlock(fullName, template.palette) === paletteFullName,
    )
    .filter(([, template]) => isTemplateShown(parts, template));
}

function templateEntry([fullName]: NamedTemplate): PaletteEntry {
  return { kind: 'template', fullName };
}

// A block's place holds the template shown instead of it, or the block; then the templates built on it (08 §5).
function entriesAt(block: string, templates: NamedTemplate[]): PaletteEntry[] {
  const instead = templates
    .filter(([, template]) => template.insteadOf === block)
    .map(templateEntry);
  const after = templates
    .filter(([, template]) => template.insteadOf === undefined && template.block.name === block)
    .map(templateEntry);
  const blockEntry: PaletteEntry = { kind: 'block', fullName: block };
  return [...(instead.length > 0 ? instead : [blockEntry]), ...after];
}

// Templates with no block to sit by in this palette come last, in load order.
function listEntriesIn(parts: PaletteParts, paletteFullName: string): PaletteEntry[] {
  const blocks = listBlocksIn(parts, paletteFullName);
  const templates = listTemplatesIn(parts, paletteFullName);
  const placed = blocks.flatMap((block) => entriesAt(block, templates));
  const placedNames = new Set(placed.map((entry) => entry.fullName));
  const loose = templates.filter(([fullName]) => !placedNames.has(fullName)).map(templateEntry);
  return [...placed, ...loose];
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
    entries: listEntriesIn(parts, `${plugin}.${palette.name}`),
  };
}

function listPluginPalettes(parts: PaletteParts, plugin: string): PaletteLook[] {
  return [...parts.registry.palettes]
    .filter(([fullName]) => fullName.startsWith(`${plugin}.`))
    .map(([, palette]) => lookAtPalette(parts, plugin, palette))
    .filter((palette) => palette.entries.length > 0);
}

/** Every palette with shown entries, grouped by plugin in load order. A palette with none isn't shown (03 §10.2, 08 §5). */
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
