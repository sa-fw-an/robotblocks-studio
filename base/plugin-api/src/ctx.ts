import type { PluginApi, ProgramApi } from './api';
import type { PluginMemory } from './memory';
import type { PlainObject, PlainValue } from './plain-value';
import type { BlockId } from './project';
import type { ServiceName } from './services';
import type { SettingDefinition } from './settings';
import type { AnySlotValues, SlotDefinitions, ValueOfSlot } from './slots';
import type { MayPause, Signal, ThreadId, ThreadInfo, ThreadStatus } from './thread';

/** A stack found by its Start block, with that block's worked-out slot values. */
export type FoundStack = {
  id: BlockId;
  slots: AnySlotValues;
};

/** How to start a stack as a new thread from a block. */
export type StartThreadOptions = {
  // A helper thread ends when this thread ends.
  helper?: boolean;
  at?: number;
  // The new thread's home stack, when it runs for another stack.
  home?: BlockId;
};

/** How to run a mouth: backwards, or each block in it a number of times in a row. */
export type MouthOptions = {
  // Backwards, last block first; a stack run inside it with `runStack` runs backwards too.
  reverse?: boolean;
  // `eachTimes: 2` runs A, B as A, A, B, B, as the duplicate block does.
  eachTimes?: number;
};

/** The object a block's run gets: its only way to wait, use memory, reach services or start threads. */
export type BlockCtx<Slots extends SlotDefinitions = SlotDefinitions> = {
  /** Works out a lazy slot. It may pause inside. */
  value<Name extends keyof Slots & string>(slot: Name): MayPause<ValueOfSlot<Slots[Name]>>;
  /** Runs one of this block's mouths, and gives back a signal if one came up. */
  runMouth(mouth: string, options?: MouthOptions): MayPause<Signal | undefined>;
  /** Runs `act` at once on a throwaway copy of this thread and gives back what it returns. Nothing it does
   * is heard, seen, sent or kept, so a Value can measure the blocks in its mouth. */
  rehearse<Result>(act: (ctx: BlockCtx) => MayPause<Result>): Result;
  /** Moves this thread's time forward by this many seconds. */
  wait(seconds: number): MayPause<void>;
  /** Carries on at this exact run time, in seconds. */
  waitUntil(runTime: number): MayPause<void>;
  /** Checks again every 1/60 s of run time until the check is true. */
  waitUntilTrue(check: () => boolean): MayPause<void>;
  /** Carries on when all these threads have ended. */
  waitForThreads(ids: readonly ThreadId[]): MayPause<void>;
  /** This thread's run time, in seconds. */
  now(): number;
  /** The seeded random source, from 0 up to (not including) 1. */
  random(): number;
  /** This thread's id, name and stack. */
  readonly thread: ThreadInfo;
  /** The id of the block this run belongs to, so a message can say which block sent it. */
  readonly block: BlockId;
  /** A plugin's thread memory for this thread. Pass that plugin's memory.ts: only its own code holds it. */
  memory<Thread extends PlainObject>(definition: PluginMemory<Thread>): Thread;
  /** Another running thread's memory of a plugin, or undefined once that thread has ended. For services that report on other threads, like ensemble's. */
  memoryOf<Thread extends PlainObject>(
    thread: ThreadId,
    definition: PluginMemory<Thread>,
  ): Thread | undefined;
  /** Every thread running now, this one included, in the order they started. */
  listThreads(): ThreadStatus[];
  /** A plugin's shared memory. Pass that plugin's memory.ts: only its own code holds it. */
  sharedMemory<Shared extends PlainObject>(definition: PluginMemory<PlainObject, Shared>): Shared;
  /** One of this plugin's settings, as `api.settings.read` gives it. */
  setting<Setting extends SettingDefinition>(setting: Setting): Setting['default'];
  /** Another plugin's service. For an optional need, write `Service | undefined`: it is undefined when off. */
  service<Service>(name: ServiceName<Service>): Service;
  /** Sends a message by full name, stamped with this thread's run time. */
  send(name: string, data: PlainValue): void;
  /** Sends a message owned by the plugin of `api`, stamped with this thread: how a service reports for the block that called it. */
  sendFrom(api: PluginApi, name: string, data: PlainValue): void;
  /** Starts every stack that matches this trigger, at this thread's time or at the later run time `at`, and gives back their thread ids. */
  trigger(name: string, data: PlainValue, options?: { at?: number }): ThreadId[];
  /** The stacks whose top is this Start block, by full name, like `logic.action`. */
  findStacks(startBlock: string): FoundStack[];
  /** Runs that stack's blocks inside this thread, and gives back a signal if one came up. */
  runStack(top: BlockId): MayPause<Signal | undefined>;
  /** How many `runStack` runs this block sits inside: 0 for a block of the thread's own stack. */
  readonly stackDepth: number;
  /** Whether this block is the last to run in `top`, a stack this thread is running with `runStack`. */
  isLastBlockOf(top: BlockId): boolean;
  /** Starts that stack as a new thread, at this thread's time unless `at` says otherwise. */
  startThread(top: BlockId, options?: StartThreadOptions): ThreadId;
  /** Ends another thread. */
  stopThread(id: ThreadId): void;
  /** The project: read it, or change it with edit steps. */
  readonly program: ProgramApi;
  /** Pauses the whole program, like a breakpoint. */
  pause(): void;
  /** Stops this thread with a kind error. The code picks the words from the plugin's text files. */
  fail(code: string, params?: PlainObject): never;
};
