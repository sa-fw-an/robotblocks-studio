import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import type { Kernel } from '@rbs/kernel';

const ONE_HOUR_MS = 3_600_000; // how often to look for a new version while online

// Each build names its files anew, so the page's own script is gone from the host once a newer version is there.
// The service worker answers only GET, so HEAD reaches the host itself. Offline, nothing says the file is gone.
async function isVersionGone(): Promise<boolean> {
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  if (script === null) return false;
  return fetch(script.src, { method: 'HEAD', cache: 'no-store' }).then(
    (response) => response.status === 404,
    () => false,
  );
}

/** Registers the service worker and watches for a new version or a missing file. Use it once, in the page's root. */
export function useAppUpdate(turnedOff: Kernel['turnedOff']) {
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

  // A file that didn't load may only mean a lost connection, so the host is asked first. No reload by ourselves.
  useEffect(() => {
    function onPreloadError(): void {
      void isVersionGone().then((isGone) => {
        if (isGone) setIsFileMissing(true);
      });
    }
    // A plugin that failed at the start did so before this listened.
    if (turnedOff.some(({ reason }) => reason === 'notDownloaded')) onPreloadError();
    window.addEventListener('vite:preloadError', onPreloadError);
    return () => {
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, [turnedOff]);

  /** Runs `beforeReload` (stop the run, flush autosave), then reloads into the new version. */
  async function reload(beforeReload: () => Promise<void>): Promise<void> {
    await beforeReload();
    if (isUpdateReady) await updateServiceWorker();
    else location.reload();
  }

  return { isUpdateReady, isFileMissing, reload };
}
