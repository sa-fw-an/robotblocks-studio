import type { PieceButtonState, PluginApi } from '@rbs/plugin-api';
import type { FeatureCheck, ServerCheckService } from '../server-check/services';

// Often enough that a server started, or an address typed in Settings, shows within a few seconds.
// A good answer is kept for a minute by server-check, so most checks ask nothing of the server.
const CHECK_EVERY_MS = 10_000;

// With no server address set, Planet is not part of this app: the globe hides. Otherwise it says why it is off.
function buttonFor(check: FeatureCheck, server: ServerCheckService): PieceButtonState {
  if (check.isOn) return { kind: 'ready' };
  if (check.reason === 'noAddress') return { kind: 'hidden' };
  return { kind: 'greyed', why: server.whyOff(check.reason) };
}

/** The globe button's `watchButton`: asks whether the server has Planet now, every few seconds and when the page gets focus. */
export function watchPlanet(api: PluginApi, show: (state: PieceButtonState) => void): () => void {
  const server = api.services.get<ServerCheckService>('server-check');
  let isWatching = true;
  const check = () => {
    void server.checkFeature('planet').then((found) => {
      if (isWatching) show(buttonFor(found, server));
    });
  };
  show({ kind: 'hidden' });
  check();
  const timer = setInterval(check, CHECK_EVERY_MS);
  window.addEventListener('focus', check);
  return () => {
    isWatching = false;
    clearInterval(timer);
    window.removeEventListener('focus', check);
  };
}
