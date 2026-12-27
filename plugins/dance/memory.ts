import type { PluginMemory } from '@rbs/plugin-api';

/** A note or drum that sounds: its run times, and the volume it starts at, 0 to 100. */
export type Sound = { start: number; end: number; volume: number };

type DanceThreadMemory = {
  // Whether a dance block started this thread, or started the thread that did.
  isDancing: boolean;
  // The run time this thread last let the others go first, or null.
  caughtUpAt: number | null;
};

type DanceSharedMemory = {
  // What sounds, for `music-loudness`.
  sounds: Sound[];
  // The last pitch that sounded, for `note-height`: the highest of those that started together.
  lastPitch: { start: number; hertz: number } | null;
};

const memory: PluginMemory<DanceThreadMemory, DanceSharedMemory> = {
  thread: { isDancing: false, caughtUpAt: null },
  copyFromStarter: ['isDancing'],
  shared: { sounds: [], lastPitch: null },
};

export default memory;
