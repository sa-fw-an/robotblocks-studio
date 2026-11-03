type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

// Chrome and Edge's install offer, which TypeScript's browser types leave out (10 §9).
declare global {
  interface WindowEventMap {
    beforeinstallprompt: InstallPromptEvent;
  }
}

/** Whether the browser offers to install the app, and a way to say yes (09 §5, 10 §9). */
export type InstallOffer = {
  isOffered: () => boolean;
  subscribe: (listener: () => void) => () => void;
  /** Shows the browser's own install question. */
  install: () => Promise<void>;
};

const RUNNING_INSTALLED = '(display-mode: standalone)';

/** Starts listening for the browser's install offer. Start it early: the offer can come before the window is drawn. */
export function watchInstallOffer(page: Window): InstallOffer {
  let offer: InstallPromptEvent | undefined;
  const listeners = new Set<() => void>();
  function change(newOffer: InstallPromptEvent | undefined): void {
    offer = newOffer;
    for (const listener of listeners) listener();
  }
  page.addEventListener('beforeinstallprompt', (event) => {
    // Kept for Settings › Project › Install app, instead of the browser's own install bar.
    event.preventDefault();
    change(event);
  });
  page.addEventListener('appinstalled', () => {
    change(undefined);
  });
  return {
    isOffered: () => offer !== undefined && !page.matchMedia(RUNNING_INSTALLED).matches,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async install() {
      const waiting = offer;
      if (waiting === undefined) return;
      // An offer can be used once; if the user says no, the browser offers again later.
      change(undefined);
      await waiting.prompt();
    },
  };
}
