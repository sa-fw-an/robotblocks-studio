// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { useRedrawOnProjectChange } from '../src/index';
import type { SentMessage } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function makeMessages() {
  const listeners = new Set<(message: SentMessage) => void>();
  const messages = {
    send: () => undefined,
    on: (_name: string, listener: (message: SentMessage) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const tellChanged = () => {
    for (const listener of listeners) listener({ name: 'program.changed', data: null });
  };
  return { messages, listeners, tellChanged };
}

function showCounter(messages: ReturnType<typeof makeMessages>['messages']) {
  let draws = 0;
  function Counter() {
    useRedrawOnProjectChange({ messages });
    draws += 1;
    return null;
  }
  const root = createRoot(document.createElement('div'));
  act(() => {
    root.render(<Counter />);
  });
  return { root, draws: () => draws };
}

test('a view draws again after a project change', () => {
  const { messages, tellChanged } = makeMessages();
  const shown = showCounter(messages);
  const before = shown.draws();

  act(tellChanged);

  expect(shown.draws()).toBe(before + 1);
});

test('a view that is gone stops listening', () => {
  const { messages, listeners } = makeMessages();
  const shown = showCounter(messages);

  act(() => {
    shown.root.unmount();
  });

  expect(listeners.size).toBe(0);
});
