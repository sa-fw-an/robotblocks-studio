import { offeredFeatures } from '@rbs/plugin-api';
import type { PieceButtonState, PluginApi } from '@rbs/plugin-api';
import type { FeatureCheck, ServerCheckService } from '../server-check/services';

// Until the server offers Planet, it is not part of this app: Planet… hides. Once offered, it says why it stopped.
function buttonFor(api: PluginApi, check: FeatureCheck): PieceButtonState {
  if (check.isOn) return { kind: 'ready' };
  const wasOffered = offeredFeatures(api.server.connection()).includes('planet');
  if (!wasOffered) return { kind: 'hidden' };
  const server = api.services.get<ServerCheckService>('server-check');
  return { kind: 'greyed', why: server.whyOff(check.reason) };
}

/** The `watchItem` of Planet… in the project menu: follows the connection to the server, so it shows Planet as soon as the server has it. */
export function watchPlanet(api: PluginApi, show: (state: PieceButtonState) => void): () => void {
  const server = api.services.get<ServerCheckService>('server-check');
  show({ kind: 'hidden' });
  return server.watchFeature('planet', (found) => {
    show(buttonFor(api, found));
  });
}
