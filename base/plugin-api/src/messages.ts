import type { PlainValue } from './plain-value';

/** A message as listeners get it: its full name, its frozen plain data, and its run time if it came from a block. */
export type SentMessage = {
  name: string;
  data: PlainValue;
  runTime?: number;
};

/** Sending and listening to messages: "this happened". */
export type MessagesApi = {
  /** Sends a message by full name, like `logic.printed`. Only the owner of the topic may send it. */
  send(name: string, data: PlainValue): void;
  /** Listens to a message by full name, like `run.started`. Call the returned function to stop; the Kernel also stops when the plugin stops. */
  on(name: string, listener: (message: SentMessage) => void): () => void;
};
