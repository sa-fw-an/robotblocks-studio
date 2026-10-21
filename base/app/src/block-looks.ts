import type { Registry } from '@rbs/kernel';
import type { BlockDefinition, BlockText } from '@rbs/plugin-api';
import type { FindText } from './find-text';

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

// A palette the plugin doesn't list still gives a colour name; the theme's fallback colours it (09 §8).
function findColorName(registry: Registry, plugin: string, palette: string): string {
  const color = registry.palettes.get(`${plugin}.${palette}`)?.color ?? palette;
  return `${plugin}.${color}`;
}

/** Gives a registered block's look, or undefined for a block no plugin that is on adds (a placeholder, 05 §9). */
export function lookUpBlock(
  registry: Registry,
  findText: FindText,
  fullName: string,
): BlockLook | undefined {
  const definition = registry.blocks.get(fullName);
  if (definition === undefined) return undefined;
  const plugin = fullName.slice(0, fullName.indexOf('.'));
  return {
    fullName,
    definition,
    text: readBlockText(findText, fullName, definition),
    colorName: findColorName(registry, plugin, definition.palette),
  };
}
