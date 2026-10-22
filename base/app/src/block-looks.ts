import type { Registry } from '@rbs/kernel';
import type { BlockDefinition, BlockText } from '@rbs/plugin-api';
import type { FindText } from './find-text';
import { paletteOfBlock } from './palette-list';

/** One kind of block as the editor draws and reads it out: its form, its words and its colour name (08 §4.1). */
export type BlockLook = {
  fullName: string;
  definition: BlockDefinition;
  text: BlockText;
  // Like `logic.flow`. The theme turns it into real colours (04 §9).
  colorName: string;
};

function wordsByName(
  names: readonly string[],
  findKey: (name: string) => string,
): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, findKey(name)]));
}

function readBlockText(
  findText: FindText,
  fullName: string,
  definition: BlockDefinition,
): BlockText {
  const mouths = 'mouths' in definition ? (definition.mouths ?? []) : [];
  // A block with one mouth shows no mouth label (04 §4.1).
  const labelledMouths = mouths.length < 2 ? [] : mouths;
  return {
    label: findText(`${fullName}.label`),
    help: findText(`${fullName}.help`),
    slots: wordsByName(Object.keys(definition.slots ?? {}), (slot) =>
      findText(`${fullName}.slots.${slot}`),
    ),
    mouths: wordsByName(labelledMouths, (mouth) => findText(`${fullName}.mouths.${mouth}`)),
  };
}

// A block takes its palette's colour, even in another plugin's palette. A palette no plugin
// lists still gives a colour name; the theme's fallback colours it (09 §8).
function findColorName(registry: Registry, fullName: string, palette: string): string {
  const paletteFullName = paletteOfBlock(fullName, palette);
  const owner = paletteFullName.slice(0, paletteFullName.indexOf('.'));
  const shortName = paletteFullName.slice(owner.length + 1);
  const color = registry.palettes.get(paletteFullName)?.color ?? shortName;
  return `${owner}.${color}`;
}

/** Gives a registered block's look, or undefined for a block no plugin that is on adds (a placeholder, 05 §9). */
export function lookUpBlock(
  registry: Registry,
  findText: FindText,
  fullName: string,
): BlockLook | undefined {
  const definition = registry.blocks.get(fullName);
  if (definition === undefined) return undefined;
  return {
    fullName,
    definition,
    text: readBlockText(findText, fullName, definition),
    colorName: findColorName(registry, fullName, definition.palette),
  };
}
