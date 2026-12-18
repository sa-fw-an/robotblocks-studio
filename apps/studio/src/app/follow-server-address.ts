import type { ServerConnector, UserSettings } from '@rbs/app';
import type { PlainValue } from '@rbs/plugin-api';
import { chosenServerAddress } from '../server-address';

type Values = Readonly<Record<string, PlainValue>>;

/** Opens the server connection to the address stored at start, before the plugins ask about it. */
export function connectAtStart(connector: ServerConnector, storedValues: Values): void {
  connector.connectTo(chosenServerAddress(storedValues));
}

/** Points the server connection at the address in Settings, again each time it changes there. */
export function followServerAddress(connector: ServerConnector, userSettings: UserSettings): void {
  const connectNow = () => {
    connector.connectTo(chosenServerAddress(userSettings.read()));
  };
  connectNow();
  userSettings.subscribe(connectNow);
  // Leaving the page closes the connection, so the server isn't left holding it; coming back opens it again.
  window.addEventListener('pagehide', () => {
    connector.connectTo(null);
  });
  window.addEventListener('pageshow', connectNow);
}
