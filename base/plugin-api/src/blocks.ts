import type { BlockCtx } from './ctx';
import type { PlainValue } from './plain-value';
import type { SlotDefinitions, SlotValues } from './slots';
import type { TemplateBlock } from './templates';
import type { RunResult, SignalRun } from './thread';
import type { Value, ValueTypeName } from './values';

/** One of the six block shapes. The shape decides where a block connects. */
export type Shape = 'command' | 'holder' | 'start' | 'end' | 'value' | 'yes-no';

/** What starts a Start block's stack: Play, a call, a tool click, or a plugin's named trigger. */
export type Trigger<Slots extends SlotDefinitions = SlotDefinitions> =
  | 'play'
  | 'call'
  | 'tool'
  | {
      on: string;
      // Picks which stacks start. Without it, every stack with this trigger starts.
      matches?(slots: SlotValues<Slots>, data: PlainValue): boolean;
    };

type BlockBasics<Slots extends SlotDefinitions> = {
  name: string;
  // This plugin's palette by short name, or a palette of a plugin it needs by full name, like `tools.tools`.
  palette: string;
  slots?: Slots;
  // Full names of blocks this one works best inside. A soft hint only.
  belongsInside?: readonly string[];
  // The block reads key presses, so while a run goes Space reaches the program, not Play or Stop.
  readsKeys?: true;
  // A small stack that shows the block in use, in its help, to drag out. Plain data, like a template.
  // It may use any plugin's blocks, like `logic.repeat`; it shows only while every block it uses is on and shown.
  example?: TemplateBlock;
};

/** A Command block: snaps above and below other blocks. A block that does nothing has no run. */
export type CommandBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'command';
  run?(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Holder block: a Command with one or more named mouths. */
export type HolderBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'holder';
  mouths: readonly [string, ...string[]];
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Start block: wraps its stack in its one mouth, `do`, and says what starts it. */
export type StartBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'start';
  trigger: Trigger<Slots>;
  // Only for the trigger `'tool'`: the short name of this plugin's tool a click opens.
  tool?: string;
};

/** An End block: nothing goes below it. Only `forever` has a mouth. */
export type EndBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'end';
  mouths?: readonly ['do'];
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): SignalRun;
};

/** A Value block: plugs into a slot and gives back a value of its `gives` type. */
export type ValueBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'value';
  gives: ValueTypeName;
  // The blocks inside are worked out, never seen or heard: run them with `ctx.rehearse`.
  mouths?: readonly ['do'];
  // A plain value block: one slot, drawn as the value itself. A typed value dragged out of a slot
  // of the same type becomes one.
  plain?: true;
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): RunResult<Value>;
};

/** A Yes/No block: a Value that always gives back yes or no. */
export type YesNoBlock<Slots extends SlotDefinitions = SlotDefinitions> = BlockBasics<Slots> & {
  shape: 'yes-no';
  // A plain value block: one slot, drawn as the value itself. A typed value dragged out of a slot
  // of the same type becomes one.
  plain?: true;
  run(ctx: BlockCtx<Slots>, slots: SlotValues<Slots>): RunResult<boolean>;
};

/** A block definition: the one form a plugin fills in for each block, one per file. */
export type BlockDefinition<Slots extends SlotDefinitions = SlotDefinitions> =
  | CommandBlock<Slots>
  | HolderBlock<Slots>
  | StartBlock<Slots>
  | EndBlock<Slots>
  | ValueBlock<Slots>
  | YesNoBlock<Slots>;

/** The one mouth of every Start block. A released name, so it never changes. */
export const START_MOUTH = 'do';

/** A block's mouths in the order its definition lists them. A Start's one mouth is `START_MOUTH`. */
export function mouthsOf(definition: BlockDefinition): readonly string[] {
  if (definition.shape === 'holder') return definition.mouths;
  if (definition.shape === 'start') return [START_MOUTH];
  if (definition.shape === 'end' || definition.shape === 'value') return definition.mouths ?? [];
  return [];
}

/** Gives back the block as it is. It is only there so TypeScript knows each slot's value type inside `run`. */
export function defineBlock<const Slots extends SlotDefinitions>(
  block: BlockDefinition<Slots>,
): BlockDefinition<Slots> {
  return block;
}
