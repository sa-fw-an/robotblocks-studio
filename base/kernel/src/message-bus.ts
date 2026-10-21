import type { PlainValue, SentMessage } from '@rbs/plugin-api';

// Stops a listener that keeps sending what it hears from looping for ever (03 §7).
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
  on(name: string, hear: (message: SentMessage) => void, plugin?: string): void;
  removeListeners(plugin: string): void;
};

function freezeAll(value: PlainValue): PlainValue {
  if (typeof value !== 'object' || value === null) return value;
  for (const inner of Object.values(value)) freezeAll(inner);
  return Object.freeze(value);
}

type ReportError = (error: Error) => void;

function deliver(message: SentMessage, listeners: Listener[], reportError: ReportError): void {
  for (const listener of listeners.filter((candidate) => candidate.name === message.name)) {
    try {
      listener.hear(message);
    } catch (error) {
      // A listener that throws is skipped; the others still hear the message (03 §7).
      const listenerName = listener.plugin ?? 'the base';
      reportError(new Error(`${listenerName} failed on ${message.name}`, { cause: error }));
    }
  }
}

export function makeMessageBus(reportError: ReportError): MessageBus {
  const listeners: Listener[] = [];
  const waiting: SentMessage[] = [];
  let isDeliveryBooked = false;

  function deliverWaiting(): void {
    isDeliveryBooked = false;
    let deliveredCount = 0;
    for (let message = waiting.shift(); message !== undefined; message = waiting.shift()) {
      if (deliveredCount === MESSAGE_LIMIT_PER_DELIVERY) {
        reportError(new Error(`Over ${MESSAGE_LIMIT_PER_DELIVERY} messages in a row: dropped`));
        waiting.length = 0;
        break;
      }
      deliver(message, listeners, reportError);
      deliveredCount++;
    }
  }

  return {
    send(message) {
      // A copy, so freezing it never freezes the sender's own object (03 §7).
      const data = freezeAll(structuredClone(message.data));
      waiting.push({ ...message, data });
      if (isDeliveryBooked) return;
      isDeliveryBooked = true;
      // Delivered after the sender's current step, never in the middle of another listener (03 §7).
      queueMicrotask(deliverWaiting);
    },
    on(name, hear, plugin) {
      listeners.push({ name, hear, plugin });
    },
    removeListeners(plugin) {
      const kept = listeners.filter((listener) => listener.plugin !== plugin);
      listeners.splice(0, listeners.length, ...kept);
    },
  };
}
