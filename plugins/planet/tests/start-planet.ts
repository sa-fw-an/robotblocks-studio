import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import type { SavePointsRestoreService } from '../../save-points/services';
import type { FeatureCheck, ServerCheckService } from '../../server-check/services';
import { afterEach, vi } from 'vitest';
import contents from '../main';
import { makeFakeDraftsDb } from './fake-drafts-db';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

// The words for a full text key, from Planet's English words, like a running app finds them.
function findEnglish(fullKey: string): string {
  let found: PlainValue = { planet: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** What the stand-in server-check says of Planet now, and who watches it, so a test can change it. */
export function makeCheck(first: FeatureCheck) {
  let check = first;
  const watchers = new Set<(check: FeatureCheck) => void>();
  return {
    read: () => check,
    watch(show: (check: FeatureCheck) => void) {
      watchers.add(show);
      show(check);
      return () => {
        watchers.delete(show);
      };
    },
    change: (next: FeatureCheck) => {
      check = next;
      for (const show of [...watchers]) show(next);
    },
  };
}

// A plugin's tests may not import another plugin, so server-check is a stand-in that gives this check.
function serverCheckStandIn(check: ReturnType<typeof makeCheck>) {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve(check.read()),
    watchFeature: (_feature, show) => check.watch(show),
    whyOff: (reason) => `off because ${reason}`,
    // Planet calls its routes itself, at the address the check gives.
    call: () => Promise.resolve({ isOk: false, error: 'no-answer' }),
  };
  return standIn('server-check', 'server-check', service);
}

// A stand-in plugin that gives one service, so a test can start Planet beside it.
function standIn(plugin: string, serviceName: string, service: object) {
  const label = { name: plugin, version: 1, api: PLUGIN_API_VERSION, title: '' };
  return {
    info: { ...label, description: '', needs: [] },
    load: () =>
      Promise.resolve({
        start: (api: PluginApi) => {
          api.services.provide(serviceName, service);
        },
      }),
  };
}

/** Stands in for the browser's locks, which every tab shares: one holder at a time, and the others get null. */
export function stubLocks(): void {
  let isHeld = false;
  const request = async (
    _name: string,
    _options: object,
    act: (lock: object | null) => Promise<unknown>,
  ) => {
    if (isHeld) return act(null);
    isHeld = true;
    try {
      return await act({});
    } finally {
      isHeld = false;
    }
  };
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
}

// A Planet left running would answer the next test's events, and could hold its lock.
const running: { stopPlugins: () => void }[] = [];
afterEach(() => {
  for (const kernel of running.splice(0)) kernel.stopPlugins();
});

/** Starts Planet with server-check giving `check`, its drafts in a fresh fake IndexedDB, and with
 * `restore` a stand-in save-points plugin for going back to a version. */
export async function startPlanet(
  check: FeatureCheck | ReturnType<typeof makeCheck>,
  base: Partial<BaseParts> = {},
  restore?: SavePointsRestoreService,
) {
  vi.stubGlobal('indexedDB', makeFakeDraftsDb().indexedDB);
  stubLocks();
  const savePoints =
    restore === undefined ? [] : [standIn('save-points', 'save-points.restore', restore)];
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      serverCheckStandIn('read' in check ? check : makeCheck(check)),
      ...savePoints,
    ],
    chosen: restore === undefined ? [info.name] : [info.name, 'save-points'],
    base: { ...makeBaseStandIns(), findText: findEnglish, ...base },
    reportError: (error) => {
      throw error;
    },
  });
  running.push(kernel);
  return kernel;
}
