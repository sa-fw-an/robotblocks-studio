/** The functions that wait to hear about a change: `subscribe` adds one and gives back a way to stop, `tell` calls them all. */
export type Listeners<Update = void> = {
  subscribe: (listener: (update: Update) => void) => () => void;
  tell: (update: Update) => void;
};

/** Makes a set of listeners with nobody in it. */
export function makeListeners<Update = void>(): Listeners<Update> {
  const listeners = new Set<(update: Update) => void>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tell: (update) => {
      // A copy, since a listener may redraw the window, which stops listening and starts again.
      for (const listener of [...listeners]) listener(update);
    },
  };
}
