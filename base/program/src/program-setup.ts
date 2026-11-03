import type { BlockDefinition, PluginContents, PlainValue, UpgradeStep } from '@rbs/plugin-api';

export type InstalledPlugin = {
  name: string;
  version: number;
  upgrades: readonly UpgradeStep[];
  adjustIncoming?: PluginContents['adjustIncoming'];
};

// The Program takes what it needs from the Kernel as plain inputs, so tests need no Kernel (05 §14).
export type ProgramSetup = {
  // Plugins that are on, in load order: upgrades run in this order (05 §8.1).
  plugins: readonly InstalledPlugin[];
  findBlock(fullName: string): BlockDefinition | undefined;
  send(messageName: string, data: PlainValue): void;
};
