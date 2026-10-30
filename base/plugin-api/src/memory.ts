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
  // Method syntax, so a plugin's memory with its own types still fits where any memory is expected.
  /** More fields for the Status tool, worked out from this thread's memory and the shared memory together (06 §5.1). */
  statusFields?(thread: Thread, shared: Shared): PlainObject;
};
