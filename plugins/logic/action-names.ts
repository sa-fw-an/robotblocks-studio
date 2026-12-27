import { firstFreeName, nameKey, pluggedBlockId } from '@rbs/plugin-api';
import type { Change, PluginApi, Project, ProjectSlotValue } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from './actions';
import { isNameSlotOf } from './name-slots';
import type { NameSlot } from './name-slots';
import type { LogicActionsService } from './services';

const ACTION_BLOCK = 'logic.action';
const TEXT_BLOCK = 'logic.text';
const TEXT_SLOT = 'value';

// A text block plugged into the slot holds the name in its own slot, like the one in `do "verse"`.
function readName(
  project: Project,
  place: Omit<NameSlot, 'name'>,
  value: ProjectSlotValue,
): NameSlot | undefined {
  if (typeof value === 'string') return { ...place, name: value };
  const block = pluggedBlockId(value);
  const text = block === undefined ? undefined : project.blocks[block];
  const name = text?.slots?.[TEXT_SLOT];
  if (block === undefined || text?.name !== TEXT_BLOCK || typeof name !== 'string')
    return undefined;
  return { block, blockName: TEXT_BLOCK, slot: TEXT_SLOT, name };
}

// Every place that names an action, in any plugin's block, the action blocks' own names too.
function listActionNames(api: PluginApi): NameSlot[] {
  const project = api.program.read();
  const definitions = new Map(api.blocks.list().map(({ name, definition }) => [name, definition]));
  return Object.entries(project.blocks).flatMap(([id, block]) =>
    Object.entries(definitions.get(block.name)?.slots ?? {}).flatMap(([slotName, slot]) => {
      if (!isNameSlotOf(slot, ACTION_NAME_SLOT.options.kind)) return [];
      const place = { block: id, blockName: block.name, slot: slotName };
      return readName(project, place, block.slots?.[slotName] ?? slot.default) ?? [];
    }),
  );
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
