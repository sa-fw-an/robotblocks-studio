import type { PluginApi } from './api';
import type { ThreadInfo } from './thread';

/** What the `prepare` and `reset` hooks are told about the run that is starting (06 §16). */
export type RunInfo = {
  // A headless run has no screen or speakers, so plugins switch to quiet stand-ins.
  isHeadless: boolean;
};

/** A plugin's functions for the moments of a run (06 §3). */
export type RunHooks = {
  /** Gets ready before the run starts, like loading sounds. The run waits for it. A headless run must not ask for a device (07 §13.2). */
  prepare?(api: PluginApi, run: RunInfo): Promise<void>;
  /** On Play only: put this plugin's things back, in load order. */
  reset?(api: PluginApi, run: RunInfo): void;
  /** A thread ended, for any reason. */
  threadEnded?(api: PluginApi, thread: ThreadInfo): void;
  /** Stop was pressed, even while `prepare` still waits: go quiet, cancel what is booked, let go of devices. */
  stopped?(api: PluginApi): void;
};
