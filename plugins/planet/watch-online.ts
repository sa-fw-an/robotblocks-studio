import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { syncDrafts } from './draft-sync';
import { readSession } from './own-projects';
import { myProjects } from './planet-memory';
import { findPlanet } from './planet-state';

// Each start of the plugin listens once; stopping it stops listening.
const listeners = new WeakMap<PluginApi, () => void>();

/** Sends the drafts saved offline, and says so when any went, or when the server refused one for good. */
export async function syncAndTell(api: PluginApi): Promise<void> {
  const planet = findPlanet(api);
  const server = api.services.get<ServerCheckService>('server-check');
  const { sent, refusal } = await syncDrafts({ server, planet, drafts: await planet.openDrafts() });
  if (sent > 0) api.notify('done.synced', { kind: 'success' });
  if (refusal !== undefined) api.notify(refusal, { kind: 'warning' });
}

// Signed out, drafts can only wait, so this offers to sign in, which sends them.
async function tellIfSignedOut(api: PluginApi): Promise<void> {
  const planet = findPlanet(api);
  if (readSession(planet) !== undefined) return;
  const mine = myProjects(planet.readMemory()).map((each) => each.repoName);
  const drafts = await (await planet.openDrafts()).list();
  if (!drafts.some((draft) => mine.includes(draft.repoName))) return;
  const act = () => {
    planet.askToSignIn(null);
  };
  api.notify('problems.draftsNeedSignIn', { action: { label: 'account.signIn', act } });
}

/** Sends the drafts when the browser is back online, and once now, in case it came back while the app was shut. */
export function startOnlineSync(api: PluginApi): void {
  // Plugins also start in Node for tests, where there is no browser window to listen to.
  if (typeof window === 'undefined') return;
  const sync = () => {
    void syncAndTell(api).then(() => tellIfSignedOut(api));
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
