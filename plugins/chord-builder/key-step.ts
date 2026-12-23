import type { BlockId, EditStep, PluginApi } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService } from '../tools/services';
import type { Key } from './keys';
import { findSetKey } from './read-setup';

function setKeyStep({ id, block }: FoundBlock, key: Key): EditStep {
  return {
    label: 'chord-builder.steps.changeKey',
    source: 'tool',
    changes: [
      { kind: 'setSlot', id, slot: 'key', before: block.slots?.key, after: key.tonic },
      { kind: 'setSlot', id, slot: 'mode', before: block.slots?.mode, after: key.mode },
    ],
    focus: [],
  };
}

/** The edit step that writes the key into the tool block's `set-key`, so the block and the tool agree; undefined when there is none. */
export function setupKeyStep(
  api: PluginApi,
  toolBlock: BlockId | undefined,
  key: Key,
): EditStep | undefined {
  const tools = api.services.get<ToolsService>('tools');
  const setKey = findSetKey(tools.listSetup(api.program.read(), toolBlock));
  return setKey === undefined ? undefined : setKeyStep(setKey, key);
}
