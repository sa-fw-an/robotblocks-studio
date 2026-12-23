import type { ServerConnector } from '@rbs/app';
import { chooseServerAddress } from '../server-address';

/** Opens the server connection to the address the app was built with, before the plugins ask about it. */
export function connectToServer(connector: ServerConnector): void {
  const connectNow = () => {
    connector.connectTo(chooseServerAddress());
  };
  connectNow();
  // Leaving the page closes the connection, so the server isn't left holding it; coming back opens it again.
  window.addEventListener('pagehide', () => {
    connector.connectTo(null);
  });
  window.addEventListener('pageshow', connectNow);
}
