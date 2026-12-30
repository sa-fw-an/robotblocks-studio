import type { BlockDefinition, PluginContents, PlainValue, UpgradeStep } from '@rbs/plugin-api';

export type InstalledPlugin = {
  name: string;
  version: number;
  upgrades: readonly UpgradeStep[];
  repairPlaceholders?: PluginContents['repairPlaceholders'];
  adjustIncoming?: PluginContents['adjustIncoming'];
  addToStep?: PluginContents['addToStep'];
};

// The Program takes what it needs from the Kernel as plain inputs, so tests need no Kernel.
export type ProgramSetup = {
  // Plugins that are on, in load order: upgrades run in this order.
  plugins: readonly InstalledPlugin[];
  findBlock(fullName: string): BlockDefinition | undefined;
  send(messageName: string, data: PlainValue): void;
};
