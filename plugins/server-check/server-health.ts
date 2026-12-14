import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from './services';

// Long enough for a slow computer, short enough that a missing server doesn't hold a plugin up.
const ANSWER_WAIT_MS = 3000;

// The answer comes from outside the app, so it is checked: `{ ok: true, features: [...] }`.
function readFeatures(answer: unknown): string[] | null {
  if (typeof answer !== 'object' || answer === null) return null;
  if (!('ok' in answer) || answer.ok !== true || !('features' in answer)) return null;
  const features = answer.features;
  if (!Array.isArray(features)) return null;
  return features.filter((feature): feature is string => typeof feature === 'string');
}

// The features the server at this address offers, or null when it gives no good answer.
async function askHealth(address: string): Promise<string[] | null> {
  try {
    const response = await fetch(`${address}/health`, {
      signal: AbortSignal.timeout(ANSWER_WAIT_MS),
    });
    if (!response.ok) return null;
    return readFeatures(await response.json());
  } catch {
    // No server, a timeout and broken JSON all mean the same to a plugin: the server does not answer.
    return null;
  }
}

/** Makes the `server-check` service for the server address the person has set now. */
export function makeServerCheck(api: PluginApi): ServerCheckService {
  let asked: { address: string; features: string[] } | undefined;

  async function featuresAt(address: string): Promise<string[] | null> {
    if (asked?.address === address) return asked.features;
    const features = await askHealth(address);
    // Only a good answer is kept, so a server started later is found on the next check.
    if (features !== null) asked = { address, features };
    return features;
  }

  return {
    async checkFeature(feature) {
      const address = api.server.address();
      if (address === null) return { isOn: false, reason: 'noAddress' };
      const features = await featuresAt(address);
      if (features === null) return { isOn: false, reason: 'noAnswer' };
      if (!features.includes(feature)) return { isOn: false, reason: 'featureOff' };
      return { isOn: true, address };
    },
    whyOff: (reason) => api.text.find(`whyOff.${reason}`),
  };
}
