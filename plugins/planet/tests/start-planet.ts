import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import type { FeatureCheck, ServerCheckService } from '../../server-check/services';
import contents from '../main';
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

// A plugin's tests may not import another plugin, so server-check is a stand-in that gives this check.
function serverCheckStandIn(check: FeatureCheck) {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve(check),
    whyOff: (reason) => `off because ${reason}`,
    // Like the real one, at the checked address: the test's stand-in fetch gives the answer.
    call: async (path, { body, waitMs }) => {
      const address = check.isOn ? check.address : '';
      const sent = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) };
      try {
        const response = await fetch(`${address}${path}`, {
          ...sent,
          signal: AbortSignal.timeout(waitMs),
        });
        const value: unknown = await response.json();
        if (response.ok) return { isOk: true, value };
        const hasError = typeof value === 'object' && value !== null && 'error' in value;
        return { isOk: false, error: hasError ? String(value.error) : 'no-answer' };
      } catch {
        return { isOk: false, error: 'no-answer' };
      }
    },
  };
  const label = { name: 'server-check', version: 1, api: PLUGIN_API_VERSION, title: '' };
  return {
    info: { ...label, description: '', needs: [] },
    load: () =>
      Promise.resolve({
        start: (api: PluginApi) => {
          api.services.provide('server-check', service);
        },
      }),
  };
}

/** Starts Planet with only its needs: server-check giving `check`, and base parts the test changes. */
export function startPlanet(check: FeatureCheck, base: Partial<BaseParts> = {}) {
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, serverCheckStandIn(check)],
    chosen: [info.name],
    base: { ...makeBaseStandIns(), findText: findEnglish, ...base },
    reportError: (error) => {
      throw error;
    },
  });
}
