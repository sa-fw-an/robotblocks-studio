import type { PluginApi } from './api';
import type { BlockDefinition } from './blocks';
import type { PluginMemory } from './memory';
import type { Project } from './project';
import type { RunHooks } from './run-hooks';
import type { SlotTypeDefinition } from './slots';
import type { ValueTypeDefinition } from './values';

/** A trigger a plugin reports. An outside trigger, like a key press, keeps a run listening (06 §6.1). */
export type TriggerDefinition = { name: string; outside?: boolean };

/** One upgrade step: updates the plugin's old saved data to the version `to` (05 §8.1). */
export type UpgradeStep = {
  to: number;
  // Runs on a copy of the project. It may change only this plugin's blocks, settings and plugin data.
  run(project: Project): void;
};

/** What a plugin's main.ts holds: everything it adds, plus its code (03 §4.1). */
export type PluginContents = {
  blocks?: BlockDefinition[];
  slotTypes?: SlotTypeDefinition[];
  valueTypes?: ValueTypeDefinition[];
  memory?: PluginMemory;
  // Short names; the Kernel adds the plugin's name in front, like `logic.printed` (03 §7).
  messages?: string[];
  triggers?: TriggerDefinition[];
  upgrades?: UpgradeStep[];
  run?: RunHooks;
  /** Runs once when the plugin is switched on: provide services, listen to messages (03 §4.3). */
  start?(api: PluginApi): void | Promise<void>;
  /** Runs once when the plugin is switched off: let go of devices. The Kernel removes the rest. */
  stop?(): void;
};

/** Gives back the plugin's contents as they are. It is only there so TypeScript checks main.ts. */
export function definePlugin(contents: PluginContents): PluginContents {
  return contents;
}
