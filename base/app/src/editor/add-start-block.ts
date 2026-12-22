import type { Registry } from '@rbs/kernel';
import { startsOnPlay } from '../window/run-source';
import type { BlockEditor } from './block-editor';
import { addToView, newBlocks } from './palette-blocks';
import { showBlock } from './show-block';

function findStartBlock(registry: Pick<Registry, 'blocks'>): string | undefined {
  const found = [...registry.blocks].find(([, definition]) => startsOnPlay(definition));
  return found?.[0];
}

/** Adds a block that starts on Play as a new stack, in one edit step, and shows it. Undefined when no plugin that is on has one. */
export function findAddStartBlock(editor: BlockEditor): (() => void) | undefined {
  const fullName = findStartBlock(editor.registry);
  if (fullName === undefined) return undefined;
  return () => {
    const moving = newBlocks(editor, fullName);
    if (moving?.kind !== 'new') return;
    addToView(editor, () => moving);
    showBlock(editor, moving.top);
  };
}
