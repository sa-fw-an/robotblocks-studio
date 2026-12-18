import type { PlainValue, SentMessage } from '@rbs/plugin-api';

// Stops a listener that keeps sending what it hears from looping for ever.
const MESSAGE_LIMIT_PER_DELIVERY = 1000;

type Listener = {
  name: string;
  hear: (message: SentMessage) => void;
  // The plugin that listens, or undefined for the base, whose listeners stay until the end.
  plugin?: string;
};

/** Carries messages from senders to listeners. It does not check who may send or listen. */
export type MessageBus = {
  send(message: SentMessage): void;
  /** Adds a listener and gives back a function that removes it again. */
  on(name: string, hear: (message: SentMessage) => void, plugin?: string): () => void;
  removeListeners(plugin: string): void;
};

function freezeAll(value: PlainValue): PlainValue {
  if (typeof value !== 'object' || value === null) return value;
  for (const inner of Object.values(value)) freezeAll(inner);
  return Object.freeze(value);
}

type ReportError = (error: Error) => void;

// An echo is a message a listener sent while another message was being delivered.
type Waiting = { message: SentMessage; isEcho: boolean };

function removeEchoes(waiting: Waiting[]): void {
  const kept = waiting.filter((item) => !item.isEcho);
  waiting.splice(0, waiting.length, ...kept);
}

function deliver(message: SentMessage, listeners: Listener[], reportError: ReportError): void {
  for (const listener of listeners.filter((candidate) => candidate.name === message.name)) {
    try {
      listener.hear(message);
    } catch (error) {
      // A listener that throws is skipped; the others still hear the message.
      const listenerName = listener.plugin ?? 'the base';
      reportError(new Error(`${listenerName} failed on ${message.name}`, { cause: error }));
    }
  }
}

// A copy, so freezing it never freezes the sender's own object.
function frozenCopy(message: SentMessage): SentMessage {
  return { ...message, data: freezeAll(structuredClone(message.data)) };
}

// Only echoes count toward the limit, so a run that prints a lot never loses output.
function deliverAll(
  waiting: Waiting[],
  readListeners: () => Listener[],
  reportError: ReportError,
): void {
  let echoCount = 0;
  for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) {
    if (next.isEcho && echoCount === MESSAGE_LIMIT_PER_DELIVERY) {
      reportError(new Error(`Over ${MESSAGE_LIMIT_PER_DELIVERY} messages in a row: dropped`));
      removeEchoes(waiting);
      continue;
    }
    if (next.isEcho) echoCount++;
    deliver(next.message, readListeners(), reportError);
  }
}

export function makeMessageBus(reportError: ReportError): MessageBus {
  let listeners: Listener[] = [];
  const waiting: Waiting[] = [];
  let isDeliveryBooked = false;
  let isDelivering = false;

  function deliverWaiting(): void {
    isDeliveryBooked = false;
    isDelivering = true;
    try {
      deliverAll(waiting, () => listeners, reportError);
    } finally {
      // Even if reporting an error throws, later messages must still be delivered.
      isDelivering = false;
    }
  }

  return {
    send(message) {
      // A loop sends a message each pass, so one nobody hears is not copied or queued at all.
      if (!listeners.some((listener) => listener.name === message.name)) return;
      waiting.push({ message: frozenCopy(message), isEcho: isDelivering });
      if (isDeliveryBooked || isDelivering) return;
      isDeliveryBooked = true;
      // Delivered after the sender's current step, never in the middle of another listener.
      queueMicrotask(deliverWaiting);
    },
    on(name, hear, plugin) {
      const listener = { name, hear, plugin };
      listeners.push(listener);
      return () => {
        listeners = listeners.filter((other) => other !== listener);
      };
    },
    removeListeners(plugin) {
      listeners = listeners.filter((listener) => listener.plugin !== plugin);
    },
  };
}
