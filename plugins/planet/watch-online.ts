import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { syncDrafts } from './draft-sync';
import { findPlanet } from './planet-state';

// Each start of the plugin listens once; stopping it stops listening.
const listeners = new WeakMap<PluginApi, () => void>();

/** Sends the drafts saved offline, and says so when any went. */
export async function syncAndTell(api: PluginApi): Promise<void> {
  const planet = findPlanet(api);
  const server = api.services.get<ServerCheckService>('server-check');
  const sent = await syncDrafts({ server, planet, drafts: await planet.openDrafts() });
  if (sent > 0) api.notify('done.synced', { kind: 'success' });
}

/** Sends the drafts when the browser is back online, and once now, in case it came back while the app was shut. */
export function startOnlineSync(api: PluginApi): void {
  // Plugins also start in Node for tests, where there is no browser window to listen to.
  if (typeof window === 'undefined') return;
  const sync = () => {
    void syncAndTell(api);
  };
  window.addEventListener('online', sync);
  listeners.set(api, sync);
  if (navigator.onLine) sync();
}

/** Stops listening for the browser coming back online. */
export function stopOnlineSync(api: PluginApi): void {
  const sync = listeners.get(api);
  if (sync === undefined) return;
  window.removeEventListener('online', sync);
  listeners.delete(api);
}
