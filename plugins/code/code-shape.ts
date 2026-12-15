import { fitsSlotValue, mouthsOf } from '@rbs/plugin-api';
import type { BlockDefinition, PlainValue, SlotDefinition } from '@rbs/plugin-api';
import { JAVASCRIPT_FORMS, methodName } from './method-names';
import type { JavaScriptForm } from './method-names';
import { operatorOf } from './operators';
import type { Operator } from './operators';

/** One slot of a block, in code order: its definition, and its default as a new block holds it. */
export type SlotShape = { name: string; definition: SlotDefinition; default: PlainValue };

// A call is `await mouse.method(…)`, a value is `mouse.method(…)` inside a slot.
type MethodForm = { form: 'call' | 'value'; method: string };

/** How one block is written as code, made from its definition. */
export type CodeShape = (MethodForm | { form: JavaScriptForm }) & {
  slots: readonly SlotShape[];
  // Each mouth of a call is written as one `async () => { … }` after the slots, in this order.
  mouths: readonly string[];
  // A Start block may only be the top block of a stack.
  isStart: boolean;
  // Nothing goes below an End block, like forever.
  isEnd: boolean;
  // A plain value block, like a number, whose slot is never empty.
  isPlain: boolean;
  // The sign of a value block written like `a + b` or `!a`, which still reads back from its call.
  operator: Operator | undefined;
};

// A slot that grows starts with `count` defaults, as a block from the palette holds it.
function slotShape(name: string, definition: SlotDefinition): SlotShape {
  if (definition.many === undefined) return { name, definition, default: definition.default };
  const items = Array.from({ length: definition.many.count }, () => definition.default);
  return { name, definition, default: items };
}

function formOf(
  fullName: string,
  definition: BlockDefinition,
): MethodForm | { form: JavaScriptForm } {
  const javaScriptForm = JAVASCRIPT_FORMS[fullName];
  if (javaScriptForm !== undefined) return { form: javaScriptForm };
  const isValue = definition.shape === 'value' || definition.shape === 'yes-no';
  return { form: isValue ? 'value' : 'call', method: methodName(fullName) };
}

/** How a block is written as code, or undefined when a default of its own doesn't fit its slot, so the code couldn't be read back. */
export function makeCodeShape(
  fullName: string,
  definition: BlockDefinition,
): CodeShape | undefined {
  const isPlain = 'plain' in definition && definition.plain === true;
  const slots = Object.entries(definition.slots ?? {});
  if (!slots.every(([, slot]) => fitsSlotValue(slot, slot.default, !isPlain))) return undefined;
  return {
    ...formOf(fullName, definition),
    slots: slots.map(([name, slot]) => slotShape(name, slot)),
    mouths: mouthsOf(definition),
    isStart: definition.shape === 'start',
    isEnd: definition.shape === 'end',
    isPlain,
    operator: operatorOf(fullName),
  };
}
