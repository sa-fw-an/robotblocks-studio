import type { BlockCtx } from './ctx';
import type { PlainValue } from './plain-value';
import type { SlotDefinitions, SlotValues } from './slots';
import type { TemplateBlock } from './templates';
import type { RunResult, SignalRun } from './thread';
import type { Value, ValueTypeName } from './values';

/** One of the six block shapes. The shape decides where a block connects (04 §4). */
export type Shape = 'command' | 'holder' | 'start' | 'end' | 'value' | 'yes-no';

/** What starts a Start block's stack: Play, a call, a tool click, or a plugin's named trigger (04 §4.3). */
export type Trigger<Slots extends SlotDefinitions = SlotDefinitions> =
  | 'play'
  | 'call'
  | 'tool'
  | {
      on: string;
      // Picks which stacks start. Without it, every stack with this trigger starts (06 §6.1).
      matches?(slots: SlotValues<Slots>, data: PlainValue): boolean;
    };

type BlockBasics<Slots extends SlotDefinitions> = {
  name: string;
  // This plugin's palette by short name, or a palette of a plugin it needs by full name, like `tools.tools` (03 §5).
  palette: string;
  slots?: Slots;
  // Full names of blocks this one works best inside. A soft hint only (04 §7).
  belongsInside?: readonly string[];
  // The block reads key presses, so while a run goes Space reaches the program, not Play or Stop (09 §7.1).
  readsKeys?: true;
  // A small stack that shows the block in use, in its help, to drag out. Plain data, like a template (04 §3, §11.2).
  // It may use any plugin's blocks, like `logic.repeat`; it shows only while every block it uses is on and shown.
  example?: TemplateBlock;
};

/** A Command block: snaps above and below other blocks. A block that does nothing has no run (04 §3). */
export type CommandBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'command';
  run?(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Holder block: a Command with one or more named mouths (04 §4.1). */
export type HolderBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'holder';
  mouths: readonly [string, ...string[]];
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Start block: wraps its stack in its one mouth, `do`, and says what starts it (04 §4.3). */
export type StartBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'start';
  trigger: Trigger<Slots>;
  // Only for the trigger `'tool'`: the short name of this plugin's tool a click opens (04 §11.4).
  tool?: string;
};

/** An End block: nothing goes below it. Only `forever` has a mouth (04 §4.2). */
export type EndBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'end';
  mouths?: readonly ['do'];
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Value block: plugs into a slot and gives back a value of its `gives` type (04 §4.4). */
export type ValueBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'value';
  gives: ValueTypeName;
  // A plain value block: one slot, drawn as the value itself. A typed value dragged out of a slot
  // of the same type becomes one (04 §4.4, 08 §6.1).
  plain?: true;
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): RunResult<Value>;
};

/** A Yes/No block: a Value that always gives back yes or no (04 §4.4). */
export type YesNoBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'yes-no';
  // A plain value block: one slot, drawn as the value itself. A typed value dragged out of a slot
  // of the same type becomes one (04 §4.4, 08 §6.1).
  plain?: true;
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): RunResult<boolean>;
};

/** A block definition: the one form a plugin fills in for each block, one per file (04 §3). */
export type BlockDefinition<Slots extends SlotDefinitions = SlotDefinitions> =
  | CommandBlock<Slots>
  | HolderBlock<Slots>
  | StartBlock<Slots>
  | EndBlock<Slots>
  | ValueBlock<Slots>
  | YesNoBlock<Slots>;

/** The one mouth of every Start block. A released name, so it never changes (04 §4.3). */
export const START_MOUTH = 'do';

/** A block's mouths in the order its definition lists them. A Start's one mouth is `START_MOUTH` (04 §4.3). */
export function mouthsOf(definition: BlockDefinition): readonly string[] {
  if (definition.shape === 'holder') return definition.mouths;
  if (definition.shape === 'start') return [START_MOUTH];
  if (definition.shape === 'end') return definition.mouths ?? [];
  return [];
}

/** Gives back the block as it is. It is only there so TypeScript knows each slot's value type inside `run`. */
export function defineBlock<const Slots extends SlotDefinitions>(
  block: BlockDefinition<Slots>,
): BlockDefinition<Slots> {
  return block;
}
