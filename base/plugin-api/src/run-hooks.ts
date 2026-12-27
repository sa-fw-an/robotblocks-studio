import type { PluginApi } from './api';
import type { BlockCtx } from './ctx';

/** What the `prepare` and `reset` hooks are told about the run that is starting. */
export type RunInfo = {
  // A headless run has no screen or speakers, so plugins switch to quiet stand-ins.
  isHeadless: boolean;
  // A loop begins again while the end of its last pass still sounds, so `reset` books changes to the picture at run time 0.
  isNextPass?: boolean;
};

/** What the `threadStarted` hook may use: the new thread, its start time, its memory, services and the project. */
export type ThreadStartCtx = Pick<
  BlockCtx,
  'thread' | 'now' | 'memory' | 'sharedMemory' | 'service' | 'program'
>;

/** A plugin's functions for the moments of a run. */
export type RunHooks = {
  /** Gets ready before the run starts, like loading sounds. The run waits for it. A headless run must not ask for a device. */
  prepare?(api: PluginApi, run: RunInfo): Promise<void>;
  /** On Play only: put this plugin's things back, in load order. */
  reset?(api: PluginApi, run: RunInfo): void;
  /** A rehearsal starts (`ctx.rehearse`): set aside what running blocks change in this plugin, and give the function that puts it back. */
  rehearse?(api: PluginApi): () => void;
  /** A thread started, for any reason, before its first block runs. */
  threadStarted?(api: PluginApi, ctx: ThreadStartCtx): void;
  /** Stop was pressed, even while `prepare` still waits: go quiet, cancel what is booked, let go of devices. */
  stopped?(api: PluginApi): void;
};
