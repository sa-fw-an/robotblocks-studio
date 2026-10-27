import { defineBlock, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

// Empty means any turtle.
const TURTLE_SLOT = { turtle: { type: 'text', default: '' } } as const;

function isTurtleNamed(data: PlainValue, name: string): boolean {
  if (name.trim() === '') return true;
  return isPlainObject(data) && data.turtle === name.trim();
}

/** A Start block that runs its stack when the pointer does something to a turtle, named by its stack's name (v3's click and cursor events). */
export function makeTurtleEventBlock(name: string, trigger: string) {
  return defineBlock({
    name,
    palette: 'sensors',
    shape: 'start',
    slots: TURTLE_SLOT,
    trigger: { on: trigger, matches: (slots, data) => isTurtleNamed(data, slots.turtle) },
  });
}
