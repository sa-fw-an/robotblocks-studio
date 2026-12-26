import { pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import { NUMBERS_ONLY_BLOCKS } from './block-kinds';
import type { BlockRule } from './block-rule';
import { ruleFor } from './block-rules';
import { withoutEmptyParts } from './conversion';
import { PLACEHOLDER_PLUGIN } from './convert-blocks';
import { lookUp } from './look-up';
import { asText } from './old-values';
import { SPECIAL_RULES } from './special-blocks';

const PREFIX = `${PLACEHOLDER_PLUGIN}.`;

// The rule's slots and mouths by the names a placeholder gave them: `arg1`, `arg2` …, then `mouth3` ….
function placeholderNames(rule: BlockRule): {
  slots: Map<string, string>;
  mouths: Map<string, string>;
} {
  const slots = rule.slots ?? [];
  const mouths = rule.mouths ?? [];
  return {
    slots: new Map(slots.map((slot, index) => [`arg${String(index + 1)}`, slot])),
    mouths: new Map(
      mouths.map((mouth, index) => [`mouth${String(slots.length + index + 1)}`, mouth]),
    ),
  };
}

function renameFields<Value>(
  fields: Readonly<Record<string, Value>>,
  names: ReadonlyMap<string, string>,
): Record<string, Value> | undefined {
  const renamed: Record<string, Value> = {};
  for (const [oldName, value] of Object.entries(fields)) {
    const name = names.get(oldName);
    if (name === undefined) return undefined;
    renamed[name] = value;
  }
  return renamed;
}

// Our block for a placeholder, or undefined when something in it has no place there: then it stays grey.
function repairedBlock(block: ProjectBlock, rule: BlockRule): ProjectBlock | undefined {
  const names = placeholderNames(rule);
  const { value, ...args } = block.slots ?? {};
  const slots = renameFields<ProjectSlotValue>(args, names.slots);
  const inside = renameFields(block.inside ?? {}, names.mouths);
  if (slots === undefined || inside === undefined) return undefined;
  if (rule.ownValue !== undefined) {
    slots[rule.ownValue] = rule.readOwnValue?.(value) ?? asText(value);
  }
  return withoutEmptyParts({
    ...block,
    name: rule.name,
    slots: { ...rule.fixed, ...slots },
    inside,
  });
}

// The plain rule for a placeholder's old block. An old block the importer treats specially stays grey, and so does
// one that reads only numbers: the importer kept those grey for what is in them.
function repairRuleFor(oldName: string): BlockRule | undefined {
  if (lookUp(SPECIAL_RULES, oldName) !== undefined || NUMBERS_ONLY_BLOCKS.has(oldName)) {
    return undefined;
  }
  return ruleFor(oldName);
}

function listPluggedBlocks(project: Project): ReadonlySet<BlockId> {
  const slots = Object.values(project.blocks).flatMap((block) => Object.values(block.slots ?? {}));
  return new Set(slots.map(pluggedBlockId).filter((id) => id !== undefined));
}

/** Turns the placeholders of projects imported before the app had their block into that block. */
export function repairPlaceholders(project: Project): void {
  const plugged = listPluggedBlocks(project);
  for (const [id, block] of Object.entries(project.blocks)) {
    if (!block.name.startsWith(PREFIX)) continue;
    const rule = repairRuleFor(block.name.slice(PREFIX.length));
    // An early importer put values it didn't know in stacks, where our value block can't sit.
    if (rule === undefined || (rule.isValue === true && !plugged.has(id))) continue;
    const repaired = repairedBlock(block, rule);
    if (repaired !== undefined) project.blocks[id] = repaired;
  }
}
