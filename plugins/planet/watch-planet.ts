import type { PieceButtonState, PluginApi } from '@rbs/plugin-api';
import type { FeatureCheck, ServerCheckService } from '../server-check/services';

// With no server address set, Planet is not part of this app: Planet… hides. Otherwise it says why it is off.
function buttonFor(check: FeatureCheck, server: ServerCheckService): PieceButtonState {
  if (check.isOn) return { kind: 'ready' };
  if (check.reason === 'noAddress') return { kind: 'hidden' };
  return { kind: 'greyed', why: server.whyOff(check.reason) };
}

/** The `watchItem` of Planet… in the project menu: follows the connection to the server, so it shows Planet as soon as the server has it. */
export function watchPlanet(api: PluginApi, show: (state: PieceButtonState) => void): () => void {
  const server = api.services.get<ServerCheckService>('server-check');
  show({ kind: 'hidden' });
  return server.watchFeature('planet', (found) => {
    show(buttonFor(found, server));
  });
}
