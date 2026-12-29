import { mouthsOf, pluginOfName } from '@rbs/plugin-api';
import type { BlockDefinition, PluginApi } from '@rbs/plugin-api';
import { codeShapesOf } from './code-shapes';
import type { CodeShapes } from './code-shapes';
import type { BlockFacts, NamedPart, PluginFacts } from './services';
import { writeForGuide } from './write-guide';

function triggerOf(definition: BlockDefinition): BlockFacts['trigger'] {
  if (definition.shape !== 'start') return '';
  return typeof definition.trigger === 'string' ? definition.trigger : 'event';
}

// A palette is the block's own plugin's, by short name, or another plugin's, by full name, like `tools.tools`.
function paletteTitle(api: PluginApi, plugin: string, palette: string): string {
  const [owner, name] = palette.includes('.') ? palette.split('.', 2) : [plugin, palette];
  return api.text.findOf(owner ?? plugin, `palettes.${name ?? palette}`) ?? palette;
}

function blockFacts(
  api: PluginApi,
  shapes: CodeShapes,
  fullName: string,
  definition: BlockDefinition,
): BlockFacts {
  const plugin = pluginOfName(fullName);
  const shortName = fullName.slice(plugin.length + 1);
  const find = (key: string) => api.text.findOf(plugin, `${shortName}.${key}`);
  const named = (kind: 'slots' | 'mouths', names: readonly string[]): NamedPart[] =>
    names.map((name) => ({ name, label: find(`${kind}.${name}`) ?? name }));
  const trigger = triggerOf(definition);
  const shape = shapes.byName.get(fullName);
  return {
    name: fullName,
    label: find('label') ?? shortName,
    palette: paletteTitle(api, plugin, definition.palette),
    shape: definition.shape,
    trigger,
    slots: named('slots', Object.keys(definition.slots ?? {})),
    mouths: named('mouths', mouthsOf(definition)),
    help: find('help') ?? '',
    searchWords: find('searchWords') ?? '',
    // A block that opens a tool when clicked does nothing in a program.
    code: shape === undefined || trigger === 'tool' ? '' : writeForGuide(shape),
  };
}

/** Each plugin that is on and has blocks, in load order, with what it is for and all about its blocks,
 * from the blocks' definitions and the plugins' own words. */
export function listPluginFacts(api: PluginApi): PluginFacts[] {
  const shapes = codeShapesOf(api.blocks);
  const plugins = new Map<string, PluginFacts>();
  for (const { name: fullName, definition } of api.blocks.list()) {
    const name = pluginOfName(fullName);
    const facts = plugins.get(name) ?? {
      name,
      title: api.text.pluginTitle(name),
      description: api.text.findOf(name, 'description') ?? '',
      blocks: [],
    };
    plugins.set(name, facts);
    facts.blocks.push(blockFacts(api, shapes, fullName, definition));
  }
  return [...plugins.values()];
}
