import { pluginOfName } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockMenuItemDefinition,
  ExporterDefinition,
  FileOpener,
  HelpPageDefinition,
  PaletteDefinition,
  PieceDefinition,
  PluginContents,
  PluginInfo,
  Project,
  ProjectMenuItemDefinition,
  ReplaceKeeper,
  SettingDefinition,
  ShortcutDefinition,
  SlotTypeDefinition,
  TemplateBlock,
  TemplateDefinition,
  ToolDefinition,
  ToolGroupDefinition,
} from '@rbs/plugin-api';

/** Everything the plugins that are on have added. Names are full names, like `logic.repeat`. */
export type Registry = {
  blocks: Map<string, BlockDefinition>;
  // In load order, then in the order each plugin lists them.
  palettes: Map<string, PaletteDefinition>;
  // In load order, then in the order each plugin lists them.
  templates: Map<string, TemplateDefinition>;
  // Kept by plugin name, in load order.
  projectTemplates: Map<string, (project: Project) => TemplateBlock[]>;
  // Each colour name's default colour, from the plugin's colors.ts.
  colors: Map<string, string>;
  slotTypes: Map<string, SlotTypeDefinition>;
  services: Map<string, object>;
  pieces: Map<string, PieceDefinition>;
  tools: Map<string, ToolDefinition>;
  // In load order, then in the order each plugin lists them.
  toolGroups: Map<string, ToolGroupDefinition>;
  exporters: Map<string, ExporterDefinition>;
  settings: Map<string, SettingDefinition>;
  projectMenuItems: Map<string, ProjectMenuItemDefinition>;
  // In load order, then in the order each plugin lists them.
  helpPages: Map<string, HelpPageDefinition>;
  blockMenuItems: Map<string, BlockMenuItemDefinition>;
  // In load order, so the plugin loaded first keeps a key two plugins give.
  shortcuts: Map<string, ShortcutDefinition>;
  // Kept by plugin name, in load order. Added with `api.files.addOpener`, while the plugin is on.
  fileOpeners: Map<string, FileOpener[]>;
  // Kept the same way. Added with `api.files.beforeReplace`, while the plugin is on.
  replaceKeepers: Map<string, ReplaceKeeper[]>;
};

export function makeEmptyRegistry(): Registry {
  return {
    blocks: new Map(),
    palettes: new Map(),
    templates: new Map(),
    projectTemplates: new Map(),
    colors: new Map(),
    slotTypes: new Map(),
    services: new Map(),
    pieces: new Map(),
    tools: new Map(),
    toolGroups: new Map(),
    exporters: new Map(),
    settings: new Map(),
    projectMenuItems: new Map(),
    helpPages: new Map(),
    blockMenuItems: new Map(),
    shortcuts: new Map(),
    fileOpeners: new Map(),
    replaceKeepers: new Map(),
  };
}

function addByFullName<Item extends { name: string }>(
  added: Map<string, Item>,
  plugin: string,
  items: readonly Item[] = [],
): void {
  for (const item of items) {
    const fullName = `${plugin}.${item.name}`;
    if (added.has(fullName)) throw new Error(`${plugin} adds "${item.name}" twice`);
    added.set(fullName, item);
  }
}

function addColors(registry: Registry, plugin: string, contents: PluginContents): void {
  for (const [name, color] of Object.entries(contents.colors ?? {})) {
    registry.colors.set(`${plugin}.${name}`, color);
  }
}

/** Throws if a block sits in another plugin's palette, like `tools.tools`, without that plugin in its needs. */
export function checkBlockPalettes(info: PluginInfo, contents: PluginContents): void {
  for (const block of contents.blocks ?? []) {
    const owner = block.palette.includes('.') ? pluginOfName(block.palette) : info.name;
    if (owner === info.name || info.needs.includes(owner)) continue;
    throw new Error(
      `${info.name}.${block.name} sits in ${block.palette}, but ${owner} is not in its needs`,
    );
  }
}

/** Every block of a template: its top block, then the blocks plugged in and inside it, and theirs. */
export function listTemplateBlocks(block: TemplateBlock): TemplateBlock[] {
  const plugged = Object.values(block.plugged ?? {});
  const inside = Object.values(block.inside ?? {}).flat();
  return [block, ...[...plugged, ...inside].flatMap(listTemplateBlocks)];
}

/** Throws if a template sits in a palette of a plugin not in its needs, or uses a block of one in neither its needs nor its optional needs. */
export function checkTemplates(info: PluginInfo, contents: PluginContents): void {
  const paletteOwners = [info.name, ...info.needs];
  const blockOwners = [...paletteOwners, ...(info.optionalNeeds ?? [])];
  for (const template of contents.templates ?? []) {
    const fullName = `${info.name}.${template.name}`;
    const { palette } = template;
    if (palette.includes('.') && !paletteOwners.includes(pluginOfName(palette))) {
      throw new Error(`${fullName} sits in ${palette}, but its plugin is not in the needs`);
    }
    for (const { name } of listTemplateBlocks(template.block)) {
      if (blockOwners.includes(pluginOfName(name))) continue;
      throw new Error(`${fullName} uses ${name}, but its plugin is not in the needs`);
    }
  }
}

export function register(registry: Registry, plugin: string, contents: PluginContents): void {
  addByFullName(registry.blocks, plugin, contents.blocks);
  addByFullName(registry.palettes, plugin, contents.palettes);
  addByFullName(registry.templates, plugin, contents.templates);
  if (contents.projectTemplates !== undefined) {
    registry.projectTemplates.set(plugin, contents.projectTemplates);
  }
  addColors(registry, plugin, contents);
  addByFullName(registry.slotTypes, plugin, contents.slotTypes);
  addByFullName(registry.pieces, plugin, contents.pieces);
  addByFullName(registry.tools, plugin, contents.tools);
  addByFullName(registry.toolGroups, plugin, contents.toolGroups);
  addByFullName(registry.exporters, plugin, contents.exporters);
  addByFullName(registry.settings, plugin, contents.settings);
  addByFullName(registry.projectMenuItems, plugin, contents.projectMenuItems);
  addByFullName(registry.helpPages, plugin, contents.helpPages);
  addByFullName(registry.blockMenuItems, plugin, contents.blockMenuItems);
  addByFullName(registry.shortcuts, plugin, contents.shortcuts);
  // Made empty now, so the plugins' openers and keepers stay in load order whenever they are added.
  registry.fileOpeners.set(plugin, []);
  registry.replaceKeepers.set(plugin, []);
}

/** Tells whether a full name, like `sound.mixer`, or a service name, like `sound`, is this plugin's. */
export function isOwnedBy(name: string, plugin: string): boolean {
  return name === plugin || name.startsWith(`${plugin}.`);
}

function removeOwned(added: Map<string, unknown>, plugin: string): void {
  for (const name of added.keys()) if (isOwnedBy(name, plugin)) added.delete(name);
}

export function removePlugin(registry: Registry, plugin: string): void {
  removeOwned(registry.blocks, plugin);
  removeOwned(registry.palettes, plugin);
  removeOwned(registry.templates, plugin);
  registry.projectTemplates.delete(plugin);
  removeOwned(registry.colors, plugin);
  removeOwned(registry.slotTypes, plugin);
  removeOwned(registry.services, plugin);
  removeOwned(registry.pieces, plugin);
  removeOwned(registry.tools, plugin);
  removeOwned(registry.toolGroups, plugin);
  removeOwned(registry.exporters, plugin);
  removeOwned(registry.settings, plugin);
  removeOwned(registry.projectMenuItems, plugin);
  removeOwned(registry.helpPages, plugin);
  removeOwned(registry.blockMenuItems, plugin);
  removeOwned(registry.shortcuts, plugin);
  registry.fileOpeners.delete(plugin);
  registry.replaceKeepers.delete(plugin);
}

/** A plugin's file opener, with the plugin's name, so its problem key finds the plugin's words. */
export type ListedOpener = { plugin: string; opener: FileOpener };

/** Every file opener, in load order, so the plugin loaded first is asked first. */
export function listFileOpeners(registry: Pick<Registry, 'fileOpeners'>): ListedOpener[] {
  return [...registry.fileOpeners].flatMap(([plugin, openers]) =>
    openers.map((opener) => ({ plugin, opener })),
  );
}

/** Every keeper that runs before Replace, in load order. */
export function listReplaceKeepers(registry: Pick<Registry, 'replaceKeepers'>): ReplaceKeeper[] {
  return [...registry.replaceKeepers.values()].flat();
}
