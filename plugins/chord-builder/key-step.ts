import type { BlockId, EditStep, PluginApi } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService } from '../tools/services';
import type { Key } from './keys';
import { findSetKey } from './read-setup';

// The edit step that writes the key into a `set-key` block, so one undo takes it back.
function setKeyStep({ id, block }: FoundBlock, key: Key): EditStep {
  // A slot with no saved value can't be set, so the block is swapped for one keeping its id and links.
  const changed = { ...block, slots: { ...block.slots, key: key.tonic, mode: key.mode } };
  return {
    label: 'chord-builder.steps.changeKey',
    source: 'tool',
    changes: [
      { kind: 'removeBlock', id, block },
      { kind: 'addBlock', id, block: changed },
    ],
    focus: [],
  };
}

/** Writes the key into the tool block's `set-key`, so the block and the tool agree. Does nothing when there is none. */
export function writeSetupKey(api: PluginApi, toolBlock: BlockId | undefined, key: Key): void {
  const tools = api.services.get<ToolsService>('tools');
  const setKey = findSetKey(tools.listSetup(api.program.read(), toolBlock));
  if (setKey !== undefined) api.program.apply(setKeyStep(setKey, key));
}
