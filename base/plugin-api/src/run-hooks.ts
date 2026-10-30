import type { PluginApi } from './api';
import type { BlockCtx } from './ctx';
import type { ThreadInfo } from './thread';

/** What the `prepare` and `reset` hooks are told about the run that is starting (06 §16). */
export type RunInfo = {
  // A headless run has no screen or speakers, so plugins switch to quiet stand-ins.
  isHeadless: boolean;
};

/** What the `threadStarted` hook may use: the new thread, its start time, its memory, services and the project (06 §3). */
export type ThreadStartCtx = Pick<
  BlockCtx,
  'thread' | 'now' | 'memory' | 'sharedMemory' | 'service' | 'program'
>;

/** A plugin's functions for the moments of a run (06 §3). */
export type RunHooks = {
  /** Gets ready before the run starts, like loading sounds. The run waits for it. A headless run must not ask for a device (07 §13.2). */
  prepare?(api: PluginApi, run: RunInfo): Promise<void>;
  /** On Play only: put this plugin's things back, in load order. */
  reset?(api: PluginApi, run: RunInfo): void;
  /** A thread started, for any reason, before its first block runs. */
  threadStarted?(api: PluginApi, ctx: ThreadStartCtx): void;
  /** A thread ended, for any reason. */
  threadEnded?(api: PluginApi, thread: ThreadInfo): void;
  /** Stop was pressed, even while `prepare` still waits: go quiet, cancel what is booked, let go of devices. */
  stopped?(api: PluginApi): void;
};
