import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PlainValue } from '@rbs/plugin-api';
import type { UserSettings } from '../window/user-settings';
import type { BlockEditor } from './block-editor';
import type { MovingBlocks } from './moving-blocks';

/** A stack the user saved to reuse: its name, and its blocks as fragment text. Plain data, never code. */
export type MyBlock = { name: string; text: string };

/** A My Block with its place in the saved list, so a row a search shows still removes the right one. */
export type NumberedMyBlock = { myBlock: MyBlock; index: number };

// Kept per user in this browser and shared by every project; never in a project.
const MY_BLOCKS_SETTING = 'app.myBlocks';

function readMyBlock(value: PlainValue): MyBlock[] {
  if (!isPlainObject(value)) return [];
  const { name, text } = value;
  return typeof name === 'string' && typeof text === 'string' ? [{ name, text }] : [];
}

/** The user's My Blocks, oldest first. Stored data may be old or broken, so anything odd is left out. */
export function readMyBlocks(values: Readonly<Record<string, PlainValue>>): MyBlock[] {
  const stored = values[MY_BLOCKS_SETTING];
  return Array.isArray(stored) ? stored.flatMap(readMyBlock) : [];
}

/** The user's My Blocks, each with its place in the saved list. */
export function readNumberedMyBlocks(
  values: Readonly<Record<string, PlainValue>>,
): NumberedMyBlock[] {
  return readMyBlocks(values).map((myBlock, index) => ({ myBlock, index }));
}

/** Saves a copy of the block and everything below and inside it as a My Block. The project doesn't change. */
export function saveMyBlock(editor: BlockEditor, block: BlockId, name: string): void {
  const text = editor.fragments.copy(editor.source.read(), [block]);
  const saved = readMyBlocks(editor.userSettings.read());
  void editor.userSettings.change(MY_BLOCKS_SETTING, [...saved, { name, text }]);
}

/** Takes one My Block out of the list. Projects that used it keep their copies. */
export function removeMyBlock(userSettings: UserSettings, index: number): void {
  const kept = readMyBlocks(userSettings.read()).filter((_myBlock, at) => at !== index);
  void userSettings.change(MY_BLOCKS_SETTING, kept);
}

/** A My Block as new blocks with new ids, to drag or add like a palette block: plain copies. */
export function myBlockToMoving(editor: BlockEditor, text: string): MovingBlocks | undefined {
  const loose = editor.fragments.toNewBlocks(text, editor.source.read());
  return loose === undefined ? undefined : { kind: 'new', ...loose };
}

/** The plugins a My Block uses that are off now, by name. While any is off, it can't be used. */
export function findPluginsOff(editor: BlockEditor, moving: MovingBlocks): string[] {
  if (moving.kind !== 'new') return [];
  const names = Object.values(moving.blocks).map((block) => block.name);
  const off = names.filter((name) => !editor.registry.blocks.has(name));
  return [...new Set(off.map((name) => name.slice(0, name.indexOf('.'))))];
}
