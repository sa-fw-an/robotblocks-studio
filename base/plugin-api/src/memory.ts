import type { PlainObject } from './plain-value';
import type { ThreadInfo } from './thread';

/** What a plugin's memory.ts holds: the first values of its thread memory and shared memory (06 §5). */
export type PluginMemory<
  Thread extends PlainObject = PlainObject,
  Shared extends PlainObject = PlainObject,
> = {
  thread?: Thread | ((thread: ThreadInfo) => Thread);
  shared?: Shared;
  // Thread-memory fields a new thread copies from the thread that started it (06 §5.1).
  copyFromStarter?: readonly string[];
  // Thread-memory fields the Status tool shows for each running thread (06 §5.1).
  showInStatus?: readonly string[];
};
