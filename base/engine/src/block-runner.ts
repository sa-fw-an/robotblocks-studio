import { isList, listChain, START_MOUTH, pluggedBlockId } from '@rbs/plugin-api';
import type {
  AnySlotValues,
  BlockCtx,
  BlockDefinition,
  BlockId,
  BlockTime,
  MayPause,
  MouthOptions,
  RunResult,
  ProjectBlock,
  ProjectSlotValue,
  Signal,
  SlotDefinition,
  Value,
} from '@rbs/plugin-api';
import { makeBlockCtx } from './block-ctx';
import { BlockFailure } from './block-failure';
import type { EngineState, FoundBlock } from './engine-state';
import { rehearse } from './rehearse';
import { checkPluggedValue, explainCrash, readSavedValue } from './slot-value';
import type { Thread } from './thread';

const LOOP_GUARD_BLOCKS = 10_000;
const LOOP_GUARD_WAIT_SECONDS = 1 / 60;
// Low enough that the usual shapes of recursion reach it before the browser runs out of stack.
const MAX_STACK_DEPTH = 100;

// One thread running the blocks of the stack whose top is `top`.
type StackRun = { state: EngineState; thread: Thread; top: BlockId };

type EnteredBlock = { definition: BlockDefinition; ctx: BlockCtx; slots: AnySlotValues };

// A run that never pauses gives back its result straight away instead of a generator.
function* finishRun<Result>(
  { definition, slots }: EnteredBlock,
  run: () => RunResult<Result>,
): MayPause<Result> {
  try {
    const result = run();
    return isGenerator(result) ? yield* result : result;
  } catch (error) {
    throw explainCrash(definition, slots, error);
  }
}

function isGenerator<Result>(result: RunResult<Result>): result is MayPause<Result> {
  if (typeof result !== 'object' || result === null || !('next' in result)) return false;
  return typeof result.next === 'function';
}

function* passLoopGuard({ thread }: StackRun): MayPause<void> {
  if (thread.blocksSinceWait >= LOOP_GUARD_BLOCKS) {
    yield { kind: 'until', time: thread.time + LOOP_GUARD_WAIT_SECONDS };
  }
  thread.blocksSinceWait += 1;
}

function* waitUntilAllowed(state: EngineState, thread: Thread): MayPause<void> {
  while (thread.hasEnded || state.blocksAllowed === 0) {
    // A held thread keeps its time and turn, so Pause and Step don't change the order.
    thread.isHeld = true;
    yield { kind: 'until', time: thread.time };
  }
}

function readBlock(state: EngineState, id: BlockId): ProjectBlock {
  const block = state.readProject().blocks[id];
  if (block === undefined) throw new Error(`There is no block with the id ${id}`);
  return block;
}

function* workOutOneValue(
  run: StackRun,
  slot: SlotDefinition,
  saved: ProjectSlotValue,
): MayPause<Value> {
  const plugged = pluggedBlockId(saved);
  if (plugged === undefined) return readSavedValue(slot, saved);
  const value = yield* runValue(run, plugged);
  return checkPluggedValue(slot, value);
}

function* workOutSlot(
  run: StackRun,
  slot: SlotDefinition,
  saved: ProjectSlotValue,
): MayPause<Value | Value[]> {
  if (slot.many === undefined) return yield* workOutOneValue(run, slot, saved);
  if (!isList(saved)) throw new Error(`A growing slot needs a list, not ${JSON.stringify(saved)}`);
  const values: Value[] = [];
  for (const item of saved) values.push(yield* workOutOneValue(run, slot, item));
  return values;
}

// A slot with no saved value yet holds its default. An empty slot is saved as null and stays empty.
function readSlot(block: ProjectBlock, name: string, slot: SlotDefinition): ProjectSlotValue {
  const saved = block.slots?.[name];
  if (saved !== undefined) return saved;
  if (slot.many === undefined) return slot.default;
  return Array.from({ length: slot.many.count }, () => slot.default);
}

function hasEmptyItem(saved: ProjectSlotValue): boolean {
  return saved === null || (isList(saved) && saved.includes(null));
}

// Slots are worked out in definition order, not label order.
function* workOutSlots(
  run: StackRun,
  block: ProjectBlock,
  definition: BlockDefinition,
): MayPause<AnySlotValues> {
  const values: AnySlotValues = {};
  for (const [name, slot] of Object.entries(definition.slots ?? {})) {
    const saved = readSlot(block, name, slot);
    // A block with an empty slot fails before it runs, even when its run never asks for that slot.
    if (hasEmptyItem(saved)) throw new BlockFailure('empty');
    if (slot.lazy === true) continue;
    values[name] = yield* workOutSlot(run, slot, saved);
  }
  return values;
}

function workOutLazySlot(
  run: StackRun,
  block: ProjectBlock,
  definition: BlockDefinition,
  name: string,
): MayPause<Value> {
  const slot = definition.slots?.[name];
  if (slot === undefined) throw new Error(`${block.name} has no slot called ${name}`);
  return workOutOneValue(run, slot, readSlot(block, name, slot));
}

// Only a stack run through runStack has calledFrom filled. A backward run ends at its first block.
function isLastBlockOf(run: StackRun, id: BlockId, top: BlockId): boolean {
  const { thread, state } = run;
  if (run.top !== top || thread.calledFrom.length === 0 || thread.backwardDepth > 0) return false;
  return listChain(state.readProject(), firstBlockOfStack(state, top)).at(-1) === id;
}

function* runStackInThread(
  run: StackRun,
  caller: BlockId,
  top: BlockId,
): MayPause<Signal | undefined> {
  if (run.thread.calledFrom.length >= MAX_STACK_DEPTH) throw new BlockFailure('tooDeep');
  run.thread.calledFrom.push(caller);
  const signal =
    run.thread.backwardDepth > 0
      ? yield* runStackBackward(run.state, run.thread, top)
      : yield* runStack(run.state, run.thread, top);
  run.thread.calledFrom.pop();
  return signal;
}

function makeCtx(run: StackRun, id: BlockId, block: ProjectBlock, found: FoundBlock): BlockCtx {
  const { definition, plugin } = found;
  return makeBlockCtx(
    run.state,
    run.thread,
    { id, top: run.top, plugin },
    {
      value: (name) => workOutLazySlot(run, block, definition, name),
      runMouth: (mouth, options) => runMouth(run, id, mouth, options),
      runStack: (top) => runStackInThread(run, id, top),
      isLastBlockOf: (top) => isLastBlockOf(run, id, top),
      rehearse: (act) =>
        rehearse(run.state, run.thread, plugin, (state, thread) =>
          act(makeCtx({ ...run, state, thread }, id, block, found)),
        ),
    },
  );
}

function* enterBlock(run: StackRun, id: BlockId): MayPause<EnteredBlock> {
  run.thread.activeBlocks.push({ block: id, top: run.top });
  yield* passLoopGuard(run);
  // Pausing first makes this block wait, so Step or Continue runs it.
  if (run.state.pauseAt.has(id)) run.state.pauseRun(id);
  yield* waitUntilAllowed(run.state, run.thread);
  run.state.blocksAllowed -= 1;
  const block = readBlock(run.state, id);
  const found = run.state.blocks.get(block.name);
  if (found === undefined) throw new BlockFailure('missingPlugin', { block: block.name });
  const { definition } = found;
  const slots = yield* workOutSlots(run, block, definition);
  return { definition, ctx: makeCtx(run, id, block, found), slots };
}

// Gives the function to call when the block ends.
function startTiming({ state, thread }: StackRun, block: BlockId): () => void {
  if (!state.timedBlocks.has(block)) return () => undefined;
  const time: BlockTime = { block, thread: thread.info.id, start: thread.time, end: undefined };
  state.blockTimes.push(time);
  return () => {
    time.end = thread.time;
  };
}

function* runCommand(run: StackRun, id: BlockId): MayPause<Signal | undefined> {
  const entered = yield* enterBlock(run, id);
  const { definition, ctx, slots } = entered;
  run.state.bookHighlight(run.thread.time, { thread: run.thread.info.id, block: id });
  if (
    definition.shape === 'value' ||
    definition.shape === 'yes-no' ||
    definition.shape === 'start'
  ) {
    throw new Error(`${definition.name} can't run in a stack: it is a ${definition.shape} block`);
  }
  const endTiming = startTiming(run, id);
  const signal = yield* finishRun(entered, () => definition.run?.(ctx, slots));
  endTiming();
  run.thread.activeBlocks.pop();
  return signal ?? undefined;
}

function* runValue(run: StackRun, id: BlockId): MayPause<Value> {
  const entered = yield* enterBlock(run, id);
  const { definition, ctx, slots } = entered;
  if (definition.shape !== 'value' && definition.shape !== 'yes-no') {
    throw new Error(`${definition.name} can't go in a slot: it is a ${definition.shape} block`);
  }
  const value = yield* finishRun(entered, () => definition.run(ctx, slots));
  run.thread.activeBlocks.pop();
  return value;
}

function* runOneBlockTimes(
  run: StackRun,
  id: BlockId,
  times: number,
): MayPause<Signal | undefined> {
  for (let copy = 0; copy < times; copy++) {
    const signal = yield* runCommand(run, id);
    if (signal !== undefined) return signal;
  }
  return undefined;
}

// The project is read again after each block, so edits below a running block are used.
function* runBlocks(
  run: StackRun,
  first: BlockId | undefined,
  eachTimes: number,
): MayPause<Signal | undefined> {
  let id = first;
  while (id !== undefined) {
    const signal = yield* runOneBlockTimes(run, id, eachTimes);
    if (signal !== undefined) return signal;
    id = run.state.readProject().blocks[id]?.next;
  }
  return undefined;
}

function* runMouth(
  run: StackRun,
  holder: BlockId,
  mouth: string,
  options: MouthOptions = {},
): MayPause<Signal | undefined> {
  // Mouths count too, so `forever` with an empty mouth still gets the tiny wait.
  yield* passLoopGuard(run);
  run.state.mouthsAllowed -= 1;
  const first = run.state.readProject().blocks[holder]?.inside?.[mouth];
  const eachTimes = options.eachTimes ?? 1;
  if (options.reverse !== true) return yield* runBlocks(run, first, eachTimes);
  run.thread.backwardDepth += 1;
  const signal = yield* runBlocksBackward(run, first, eachTimes);
  run.thread.backwardDepth -= 1;
  return signal;
}

function* runBlocksBackward(
  run: StackRun,
  first: BlockId | undefined,
  eachTimes: number,
): MayPause<Signal | undefined> {
  for (const id of listChain(run.state.readProject(), first).reverse()) {
    const signal = yield* runOneBlockTimes(run, id, eachTimes);
    if (signal !== undefined) return signal;
  }
  return undefined;
}

function firstBlockOfStack(state: EngineState, top: BlockId): BlockId | undefined {
  const topBlock = readBlock(state, top);
  const isStart = state.blocks.get(topBlock.name)?.definition.shape === 'start';
  return isStart ? topBlock.inside?.[START_MOUTH] : top;
}

// Inside a backward mouth a called stack runs last block first too.
function* runStackBackward(
  state: EngineState,
  thread: Thread,
  top: BlockId,
): MayPause<Signal | undefined> {
  return yield* runBlocksBackward({ state, thread, top }, firstBlockOfStack(state, top), 1);
}

// A Start block's blocks sit in its `do` mouth; any other stack runs from its top.
function* runStack(state: EngineState, thread: Thread, top: BlockId): MayPause<Signal | undefined> {
  return yield* runBlocks({ state, thread, top }, firstBlockOfStack(state, top), 1);
}

/** Runs a thread's own stack. Its end is held back as a block is, so Step and Slow light the last block too. */
export function* runThreadStack(state: EngineState, thread: Thread): MayPause<Signal | undefined> {
  const signal = yield* runStack(state, thread, thread.info.stack);
  yield* waitUntilAllowed(state, thread);
  return signal;
}
