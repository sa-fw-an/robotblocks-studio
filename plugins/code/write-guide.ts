import { pluginOfName } from '@rbs/plugin-api';
import type { CodeShape, SlotShape } from './code-shape';
import type { CodeShapes } from './code-shapes';
import { writeExample } from './write-example';
import { writeLiteral } from './write-value';

// A dropdown with more choices than this lists only the first ones, so the guide stays short.
const MOST_OPTIONS = 12;

// A slot as its name, with its default when that shows how to write the value, like `value='1/4'`,
// or a dropdown's choices, like `mode='major'|'minor'|…`. A number needs no example.
function writeSlot(slot: SlotShape): string {
  const options = slot.definition.options;
  if (slot.definition.type !== 'dropdown' || options === undefined || 'kind' in options) {
    return typeof slot.default === 'number'
      ? slot.name
      : `${slot.name}=${writeLiteral(slot.default)}`;
  }
  const choices = options.slice(0, MOST_OPTIONS).map((option) => writeLiteral(option));
  return `${slot.name}=${choices.join('|')}${options.length > MOST_OPTIONS ? '|…' : ''}`;
}

/** A block as its method with its slots, then a `{ … }` for each mouth, like `playNote(value='1/4', {do})`.
 * One written as plain JavaScript is an example, like `1 + 1`. */
export function writeForGuide(shape: CodeShape): string {
  const isCall = shape.form === 'call' || shape.form === 'value';
  if (!isCall || shape.operator !== undefined) return writeExample(shape);
  const parts = [...shape.slots.map(writeSlot), ...shape.mouths.map((mouth) => `{${mouth}}`)];
  return `${shape.method}(${parts.join(', ')})`;
}

/** One plugin's blocks for the guide: the calls a stack runs, the start blocks, and the values that go in a slot. */
type GuideGroup = { plugin: string; calls: string[]; starts: string[]; values: string[] };

function groupOf(groups: GuideGroup[], plugin: string): GuideGroup {
  const found = groups.find((group) => group.plugin === plugin);
  if (found !== undefined) return found;
  const group: GuideGroup = { plugin, calls: [], starts: [], values: [] };
  groups.push(group);
  return group;
}

function writeGroup(group: GuideGroup): string {
  const lines = [`## ${group.plugin}`];
  if (group.calls.length > 0) lines.push(`calls: ${group.calls.join(' ')}`);
  if (group.starts.length > 0) {
    lines.push(`each the only block of its own stack: ${group.starts.join(' ')}`);
  }
  if (group.values.length > 0) lines.push(`values: ${group.values.join(' ')}`);
  return lines.join('\n');
}

/** The guide for an AI model: every block the code knows but `leftOut`, as method, slots and mouths, by
 * plugin, from the same code shapes as How to write it. Plain JavaScript forms, like `for` and `+`, are left out. */
export function writeGuide(shapes: CodeShapes, leftOut: ReadonlySet<string>): string {
  const groups: GuideGroup[] = [];
  for (const [fullName, shape] of shapes.byName) {
    if (leftOut.has(fullName) || shape.operator !== undefined) continue;
    if (shape.form !== 'call' && shape.form !== 'value') continue;
    const group = groupOf(groups, pluginOfName(fullName));
    const line = writeForGuide(shape);
    if (shape.isStart) group.starts.push(line);
    else if (shape.form === 'call') group.calls.push(line);
    else group.values.push(line);
  }
  return groups.map(writeGroup).join('\n');
}
