import type { PluginApi } from './api';
import type { BlockMenuItemDefinition } from './block-menu-items';
import type { BlockDefinition } from './blocks';
import type { ColorDefaults } from './colors';
import type { ExporterDefinition } from './exporters';
import type { HelpPageDefinition } from './help-pages';
import type { Incoming, IncomingChanges } from './incoming';
import type { Change } from './edit-steps';
import type { PluginMemory } from './memory';
import type { ComingStep } from './new-names';
import type { ProjectMenuItemDefinition } from './project-menu-items';
import type { PaletteDefinition } from './palettes';
import type { PieceDefinition } from './pieces';
import type { Project } from './project';
import type { RunHooks } from './run-hooks';
import type { SettingDefinition } from './settings';
import type { ShortcutDefinition } from './shortcuts';
import type { SlotTypeDefinition } from './slots';
import type { TemplateBlock, TemplateDefinition } from './templates';
import type { ToolDefinition, ToolGroupDefinition } from './tools';

/** A trigger a plugin reports. An outside trigger, like a key press, keeps a run listening. */
export type TriggerDefinition = { name: string; outside?: boolean };

/** One upgrade step: updates the plugin's old saved data to the version `to`. */
export type UpgradeStep = {
  to: number;
  // Runs on a copy of the project. It may change only this plugin's blocks, settings and plugin data.
  run(project: Project): void;
};

/** What a plugin's main.ts holds: everything it adds, plus its code. */
export type PluginContents = {
  blocks?: BlockDefinition[];
  // In the order the palette bar shows them.
  palettes?: PaletteDefinition[];
  // Each sits right after its top block on the palette, or in place of the block it is `insteadOf`.
  templates?: TemplateDefinition[];
  /** Ready-made stacks from the open project, like "do jump" for the action jump. Called after each edit, so keep it quick. They come last on the palette their top block is on. */
  projectTemplates?: (project: Project) => TemplateBlock[];
  // From colors.ts. The theme decides the real colours; these are only for names it doesn't list.
  colors?: ColorDefaults;
  slotTypes?: SlotTypeDefinition[];
  memory?: PluginMemory;
  // Short names; the Kernel adds the plugin's name in front, like `logic.printed`.
  messages?: string[];
  triggers?: TriggerDefinition[];
  upgrades?: UpgradeStep[];
  // Changes each project in place as it opens, after the upgrades: placeholders this plugin once made become blocks the app has now.
  repairPlaceholders?: (project: Project) => void;
  pieces?: PieceDefinition[];
  tools?: ToolDefinition[];
  // In the order the tools list shows them.
  toolGroups?: ToolGroupDefinition[];
  exporters?: ExporterDefinition[];
  settings?: SettingDefinition[];
  // Items in the project menu, after Examples….
  projectMenuItems?: ProjectMenuItemDefinition[];
  // Pages in Help › Guide, in the order they are read.
  helpPages?: HelpPageDefinition[];
  // A full text key: what the plugin does with people's data, shown in About › Privacy under the plugin's title.
  // Each line of the text is a paragraph.
  privacy?: string;
  blockMenuItems?: BlockMenuItemDefinition[];
  // Alt shortcuts, like Alt+E. A key the base uses, or one another plugin gave first, does nothing.
  shortcuts?: ShortcutDefinition[];
  run?: RunHooks;
  /** Runs before a paste or a merge adds blocks: renames clashing names, combines plugin data. */
  adjustIncoming?: (incoming: Incoming) => IncomingChanges;
  /** Runs before each new edit step, so keep it quick: the changes that go with it, like blocks that follow a new name. They join the step, so one undo takes it all back. */
  addToStep?: (coming: ComingStep) => Change[];
  /** Runs once when the plugin is switched on: provide services, listen to messages. */
  start?(api: PluginApi): void | Promise<void>;
  /** Runs once when the plugin is switched off, with the same `api` as `start`: let go of devices. The Kernel removes the rest. */
  stop?(api: PluginApi): void;
};

/** Gives back the plugin's contents as they are. It is only there so TypeScript checks main.ts. */
export function definePlugin(contents: PluginContents): PluginContents {
  return contents;
}
