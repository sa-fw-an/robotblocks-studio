import { mouthsOf } from '@rbs/plugin-api';
import type { PlainValue, SlotDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { CODE_SHAPES } from '../../../plugins/code/code-shapes';
import { startTestBase } from './test-base';

const OWNERS = ['logic', 'stage', 'turtle', 'sound', 'music', 'drums'];

// What a palette block holds in the slot: a slot that grows starts with `count` defaults.
function startValue(slot: SlotDefinition): PlainValue {
  return slot.many === undefined ? slot.default : Array(slot.many.count).fill(slot.default);
}

test("each code shape has the real block's slots, defaults and mouths, in the block's order", async () => {
  const base = await startTestBase(OWNERS);

  for (const [fullName, shape] of Object.entries(CODE_SHAPES)) {
    const definition = base.programSetup.findBlock(fullName);
    if (definition === undefined) throw new Error(`No block called ${fullName}`);
    const slots = Object.entries(definition.slots ?? {}).map(([name, slot]) => ({
      name,
      default: startValue(slot),
    }));
    expect({ fullName, slots, mouths: mouthsOf(definition) }).toEqual({
      fullName,
      slots: shape.slots,
      mouths: shape.mouths,
    });
  }
});

test('only value and yes/no blocks are written as values, and only Start blocks are marked as starts', async () => {
  const base = await startTestBase(OWNERS);

  for (const [fullName, shape] of Object.entries(CODE_SHAPES)) {
    const blockShape = base.programSetup.findBlock(fullName)?.shape;
    const isValue = blockShape === 'value' || blockShape === 'yes-no';
    expect({ fullName, isValue, isStart: blockShape === 'start' }).toEqual({
      fullName,
      isValue: shape.form === 'value',
      isStart: shape.isStart === true,
    });
  }
});
