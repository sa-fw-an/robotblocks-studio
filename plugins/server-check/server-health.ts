import type { PluginApi } from '@rbs/plugin-api';
import { callServer } from './server-call';
import type { FeatureCheck, ServerCheckService } from './services';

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

// One request to the server, for when its connection is not open yet.
async function askHealth(address: string): Promise<readonly string[] | null> {
  const answer = await callServer(address, '/health', { waitMs: ANSWER_WAIT_MS });
  return answer.isOk ? readFeatures(answer.value) : null;
}

function checkIn(
  features: readonly string[] | null,
  feature: string,
  address: string,
): FeatureCheck {
  if (features === null) return { isOn: false, reason: 'noAnswer' };
  if (!features.includes(feature)) return { isOn: false, reason: 'featureOff' };
  return { isOn: true, address };
}

// What the connection says now, or undefined while it is still opening.
function liveCheck(api: PluginApi, feature: string): FeatureCheck | undefined {
  const address = api.server.address();
  if (address === null) return { isOn: false, reason: 'noAddress' };
  const connection = api.server.connection();
  if (connection.kind === 'connected') return checkIn(connection.features, feature, address);
  if (connection.kind === 'lost') return { isOn: false, reason: 'noAnswer' };
  return undefined;
}

// One request, for a call made while the connection is still opening or lost, so it gets a fresh answer.
async function askOnce(api: PluginApi, feature: string): Promise<FeatureCheck> {
  const address = api.server.address();
  if (address === null) return { isOn: false, reason: 'noAddress' };
  return checkIn(await askHealth(address), feature, address);
}

/** Makes the `server-check` service for the server address the person has set now. */
export function makeServerCheck(api: PluginApi): ServerCheckService {
  return {
    async checkFeature(feature) {
      const live = liveCheck(api, feature);
      if (live !== undefined && (live.isOn || live.reason !== 'noAnswer')) return live;
      return askOnce(api, feature);
    },
    watchFeature(feature, show) {
      const showLive = () => {
        const check = liveCheck(api, feature);
        if (check !== undefined) show(check);
      };
      showLive();
      return api.server.watchConnection(showLive);
    },
    whyOff: (reason) => api.text.find(`whyOff.${reason}`),
    async call(path, request) {
      const address = api.server.address();
      if (address === null) return { isOk: false, error: 'no-answer' };
      return callServer(address, path, request);
    },
  };
}
