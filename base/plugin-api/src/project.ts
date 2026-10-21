import type { PlainObject, PlainValue } from './plain-value';

/** A block's id. Short, random and unique only inside one project (05 §3.1). */
export type BlockId = string;

/** A slot value that says a Value or Yes/No block is plugged in there (05 §3.1). */
export type PluggedBlock = { block: BlockId };

/** A file slot's value: the id of a sound or picture stored in the project (05 §3.4). */
export type AssetRef = { asset: string };

/** A slot's saved value: a typed value, a plugged block, or a list of these for a slot that grows (05 §3.1). */
export type ProjectSlotValue = PlainValue | PluggedBlock | AssetRef;

/** One block as the project keeps it. Only downward links are kept (05 §3.1). */
export type ProjectBlock = {
  name: string;
  slots?: Record<string, ProjectSlotValue>;
  next?: BlockId;
  inside?: Record<string, BlockId>;
  collapsed?: boolean;
  data?: PlainValue;
};

/** One stack: its top block and where it sits in the workspace (05 §3.2). */
export type Stack = { top: BlockId; x: number; y: number };

/** A plugin the project uses, with the plugin version it was saved with (05 §3.3). */
export type ProjectPlugin = { name: string; version: number };

/** A sound or picture stored in the project (05 §3.4). */
export type ProjectAsset = {
  id: string;
  name: string;
  type: string;
  size: number;
  hash: string;
  file: string;
};

/** A whole project as plain data: what project.json holds (05 §3). */
export type Project = {
  format: number;
  id: string;
  title: string;
  created: string;
  modified: string;
  app: string;
  plugins: ProjectPlugin[];
  settings: Record<string, PlainObject>;
  pluginData: Record<string, PlainValue>;
  assets: ProjectAsset[];
  // The list's order is the stack order: the order stacks start in (05 §3.2).
  stacks: Stack[];
  blocks: Record<BlockId, ProjectBlock>;
};
