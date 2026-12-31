import { makeListeners } from '@rbs/app';

/** Whether this project is open in another tab too: storage sets it, the window shows it. */
export type OtherTabWarning = {
  show: (isOpenElsewhere: boolean) => void;
  read: () => boolean;
  subscribe: (listener: () => void) => () => void;
};

export function makeOtherTabWarning(): OtherTabWarning {
  let isShown = false;
  const listeners = makeListeners();
  return {
    show: (isOpenElsewhere) => {
      isShown = isOpenElsewhere;
      listeners.tell();
    },
    read: () => isShown,
    subscribe: listeners.subscribe,
  };
}
