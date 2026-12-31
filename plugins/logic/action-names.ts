import { firstFreeName, nameKey } from '@rbs/plugin-api';
import type { Change, PluginApi } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from './actions';
import { findNameSlots } from './name-slots';
import type { NameSlot } from './name-slots';
import type { LogicActionsService } from './services';

const ACTION_BLOCK = 'logic.action';

// Every place that names an action, in any plugin's block, the action blocks' own names too.
function listActionNames(api: PluginApi): NameSlot[] {
  const definitions = new Map(api.blocks.list().map(({ name, definition }) => [name, definition]));
  const findBlock = (fullName: string) => definitions.get(fullName);
  return findNameSlots(api.program.read(), findBlock, ACTION_NAME_SLOT.options.kind);
}

/** Makes the `logic.actions` service. */
export function makeActionsService(api: PluginApi): LogicActionsService {
  return {
    renameChanges(name, newName) {
      const [key, newKey] = [nameKey(name), nameKey(newName)];
      const names = listActionNames(api);
      const isTaken =
        newKey !== key &&
        names.some((each) => each.blockName === ACTION_BLOCK && nameKey(each.name) === newKey);
      if (newKey === '' || isTaken) return undefined;
      const { blocks } = api.program.read();
      return names
        .filter((each) => nameKey(each.name) === key)
        .map(({ block, slot }): Change => {
          const before = blocks[block]?.slots?.[slot];
          return { kind: 'setSlot', id: block, slot, before, after: newName.trim() };
        });
    },
    freeName(word) {
      const taken = new Set(listActionNames(api).map(({ name }) => nameKey(name)));
      return firstFreeName(word, (name) => taken.has(nameKey(name)));
    },
  };
}
