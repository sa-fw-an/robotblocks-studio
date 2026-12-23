import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import type { ServerAnswer, ServerCheckService } from '../../server-check/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

// The words for a full text key, from this plugin's English words, like a running app finds them.
function findEnglish(fullKey: string): string {
  let found: PlainValue = { rooms: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

// A plugin's tests may not import another plugin, so this one gives the service in its place.
function serverCheckStandIn(service: ServerCheckService) {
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

/** Starts the plugin with a stand-in server-check, whose server gives `answer` to every call. `watchers` holds who
 * listens to the server's connection. */
export function startRooms(
  answer: ServerAnswer = { isOk: false, error: 'no-answer' },
  base: Partial<BaseParts> = {},
  watchers = new Set<object>(),
) {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve({ isOn: true, address: 'http://rooms.test' }),
    watchFeature: (_feature, show) => {
      watchers.add(show);
      show({ isOn: true, address: 'http://rooms.test' });
      return () => {
        watchers.delete(show);
      };
    },
    whyOff: (reason) => reason,
    call: () => Promise.resolve(answer),
  };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, serverCheckStandIn(service)],
    chosen: [info.name],
    base: { ...makeBaseStandIns(), findText: findEnglish, ...base },
    reportError: (error) => {
      throw error;
    },
  });
}
