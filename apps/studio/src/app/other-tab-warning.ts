/** Whether this project is open in another tab too: storage sets it, the window shows it. */
export type OtherTabWarning = {
  show: (isOpenElsewhere: boolean) => void;
  read: () => boolean;
  subscribe: (listener: () => void) => () => void;
};

export function makeOtherTabWarning(): OtherTabWarning {
  let isShown = false;
  const listeners = new Set<() => void>();
  return {
    show: (isOpenElsewhere) => {
      isShown = isOpenElsewhere;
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
