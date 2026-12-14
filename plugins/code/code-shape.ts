import type { PlainValue } from '@rbs/plugin-api';

/** One slot of a block, in code order: its slot type, its default, and `many` for a slot that grows. */
export type SlotShape = { name: string; type: string; default: PlainValue; many?: true };

// A call is `await mouse.method(…)`, a value is `mouse.method(…)` inside a slot.
type MethodForm = { form: 'call' | 'value'; method: string };

// Blocks written as plain JavaScript, like `for (let i = 0; i < 4; i++)` for repeat.
type JavaScriptForm = { form: 'repeat' | 'if' | 'if-else' | 'while' };

/** How one block is written as code. */
export type CodeShape = (MethodForm | JavaScriptForm) & {
  slots: readonly SlotShape[];
  // Each mouth of a call is written as one `async () => { … }` after the slots, in this order.
  mouths: readonly string[];
  // A Start block may only be the top block of a stack.
  isStart?: true;
  // Nothing goes below an End block, like forever.
  isEnd?: true;
  // A plain value block, like a number, whose slot is never empty.
  isPlain?: true;
};

/** The code shapes of one plugin's blocks, by full name. */
export type CodeShapes = Record<string, CodeShape>;
