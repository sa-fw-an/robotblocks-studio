import type { PlainValue } from './plain-value';
import type { BlockId, ProjectAsset, ProjectBlock, ProjectSlotValue, Stack } from './project';

/** Where a block hangs below its parent: the block under it, or the first block in one of its mouths. */
export type LinkPlace = { kind: 'next' } | { kind: 'mouth'; mouth: string };

/** A stack's place in the workspace. */
export type Position = { x: number; y: number };

/** One small change inside an edit step. Each keeps what it needs to undo itself. */
export type Change =
  | { kind: 'addBlock'; id: BlockId; block: ProjectBlock }
  | { kind: 'removeBlock'; id: BlockId; block: ProjectBlock }
  | { kind: 'setLink'; parent: BlockId; place: LinkPlace; before?: BlockId; after?: BlockId }
  | {
      kind: 'setSlot';
      id: BlockId;
      slot: string;
      // Undefined means the slot has no saved value, so the block shows its default.
      before?: ProjectSlotValue;
      after?: ProjectSlotValue;
    }
  // Folds a block with a mouth to its top row, or unfolds it. A saved block leaves `collapsed` out when false.
  | { kind: 'setCollapsed'; id: BlockId; before: boolean; after: boolean }
  | { kind: 'addStack'; index: number; stack: Stack }
  | { kind: 'removeStack'; index: number; stack: Stack }
  | { kind: 'moveStack'; top: BlockId; before: Position; after: Position }
  | { kind: 'setPluginData'; plugin: string; before?: PlainValue; after?: PlainValue }
  // A project setting, kept under its plugin's name; undefined means the setting isn't saved.
  | { kind: 'setSetting'; plugin: string; setting: string; before?: PlainValue; after?: PlainValue }
  // The asset's bytes stay in browser storage by hash, so undo can bring the asset back.
  | { kind: 'addAsset'; asset: ProjectAsset }
  | { kind: 'removeAsset'; asset: ProjectAsset };

/** One undoable change to the project: the only way the project ever changes. */
export type EditStep = {
  label: string;
  source: 'user' | 'tool' | 'run';
  // Applied in order, all or nothing, and undone in reverse order.
  changes: Change[];
  focus: BlockId[];
};
