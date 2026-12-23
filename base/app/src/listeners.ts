/** The functions that wait to hear about a change: `subscribe` adds one and gives back a way to stop, `tell` calls them all. */
export function makeListeners<Update = void>() {
  const listeners = new Set<(update: Update) => void>();
  return {
    subscribe: (listener: (update: Update) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tell: (update: Update) => {
      // A copy, since a listener may redraw the window, which stops listening and starts again.
      for (const listener of [...listeners]) listener(update);
    },
  };
}
