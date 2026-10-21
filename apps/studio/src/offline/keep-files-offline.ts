function isSaveDataOn(): boolean {
  // `navigator.connection` is missing in Firefox and Safari, so it is read with care.
  const connection: unknown = Reflect.get(navigator, 'connection');
  return (
    typeof connection === 'object' &&
    connection !== null &&
    Reflect.get(connection, 'saveData') === true
  );
}

/** After the first load, asks the service worker to keep the plugin files this page loaded, for offline use (10 §5.2). */
export async function keepLoadedFilesOffline(): Promise<void> {
  if (!('serviceWorker' in navigator) || isSaveDataOn()) return;
  const registration = await navigator.serviceWorker.ready;
  const addresses = performance.getEntriesByType('resource').map((entry) => entry.name);
  registration.active?.postMessage({ type: 'CACHE_FILES', addresses });
}
