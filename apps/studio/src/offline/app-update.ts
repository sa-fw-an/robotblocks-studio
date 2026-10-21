import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const ONE_HOUR_MS = 3_600_000; // how often to look for a new version while online (10 §6.2)

/** Registers the service worker and watches for a new version or a missing file. Use it once, in the page's root. */
export function useAppUpdate() {
  const [isFileMissing, setIsFileMissing] = useState(false);
  const {
    needRefresh: [isUpdateReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_address, registration) {
      if (registration === undefined) return;
      setInterval(() => {
        if (navigator.onLine) void registration.update();
      }, ONE_HOUR_MS);
    },
  });

  // A plugin file deleted from the host after a deploy: no reload by ourselves, just the prompt (10 §6.3).
  useEffect(() => {
    function onPreloadError(): void {
      setIsFileMissing(true);
    }
    window.addEventListener('vite:preloadError', onPreloadError);
    return () => {
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, []);

  /** Runs `beforeReload` (stop the run, flush autosave), then reloads into the new version (10 §6.2). */
  async function reload(beforeReload: () => Promise<void>): Promise<void> {
    await beforeReload();
    if (isUpdateReady) await updateServiceWorker();
    else location.reload();
  }

  return { isUpdateReady, isFileMissing, reload };
}
