import type { PluginApi } from '@rbs/plugin-api';
import { callServer } from './server-call';
import type { ServerCheckService } from './services';

// Long enough for a slow computer, short enough that a missing server doesn't hold a plugin up.
const ANSWER_WAIT_MS = 3000;
// A server's features change when someone edits its settings, so a kept answer goes stale after a minute.
const KEEP_ANSWER_MS = 60_000;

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
  const answer = await callServer(address, '/health', { waitMs: ANSWER_WAIT_MS });
  return answer.isOk ? readFeatures(answer.value) : null;
}

/** Makes the `server-check` service for the server address the person has set now. */
export function makeServerCheck(api: PluginApi): ServerCheckService {
  let asked: { address: string; features: string[]; askedAt: number } | undefined;

  async function featuresAt(address: string): Promise<string[] | null> {
    const isFresh = asked !== undefined && Date.now() - asked.askedAt < KEEP_ANSWER_MS;
    if (isFresh && asked?.address === address) return asked.features;
    const features = await askHealth(address);
    // Only a good answer is kept, so a server started later is found on the next check.
    if (features !== null) asked = { address, features, askedAt: Date.now() };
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
    async call(path, request) {
      const address = api.server.address();
      if (address === null) return { isOk: false, error: 'no-answer' };
      return callServer(address, path, request);
    },
  };
}
