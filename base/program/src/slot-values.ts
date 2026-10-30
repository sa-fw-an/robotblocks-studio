import { isList } from '@rbs/plugin-api';
import type { PlainValue, Project, ProjectSlotValue, SlotTypeName } from '@rbs/plugin-api';
import { pluggedBlockId } from './links';
import type { ProgramSetup } from './program-setup';

// A plugged block's value is only known when it runs, and an empty slot holds none, so both are left out (07 §10.2).
function typedValuesIn(saved: ProjectSlotValue): PlainValue[] {
  const items = isList(saved) ? saved : [saved];
  return items.filter((item) => item !== null && pluggedBlockId(item) === undefined);
}

/** Every value typed into a slot of this type, each once, like every instrument a project names (07 §10.1). */
export function findSlotValues(
  project: Project,
  setup: ProgramSetup,
  slotType: SlotTypeName,
): PlainValue[] {
  const found = new Map<string, PlainValue>();
  for (const block of Object.values(project.blocks)) {
    const slots = setup.findBlock(block.name)?.slots ?? {};
    for (const [slotName, slot] of Object.entries(slots)) {
      if (slot.type !== slotType) continue;
      const saved = block.slots?.[slotName];
      for (const value of typedValuesIn(saved === undefined ? slot.default : saved)) {
        found.set(JSON.stringify(value), value);
      }
    }
  }
  return [...found.values()];
}
