import type { RunMessage } from './engine-state';

const TIME_DECIMALS = 3;

// One line per message, like `0.000 thread1 logic.printed "1"`, for golden traces (12 §11).
export function formatTrace(messages: readonly RunMessage[]): string {
  return messages
    .map((message) => {
      const parts = [(message.runTime ?? 0).toFixed(TIME_DECIMALS)];
      if (message.thread !== undefined) parts.push(`thread${message.thread}`);
      parts.push(message.name, JSON.stringify(message.data));
      return parts.join(' ');
    })
    .join('\n');
}
