/** Whether this project is open in another tab too: storage sets it, the window shows it (10 §7). */
export type OtherTabWarning = {
  show: () => void;
  read: () => boolean;
  subscribe: (listener: () => void) => () => void;
};

export function makeOtherTabWarning(): OtherTabWarning {
  let isShown = false;
  const listeners = new Set<() => void>();
  return {
    show: () => {
      isShown = true;
      for (const listener of listeners) listener();
    },
    read: () => isShown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
