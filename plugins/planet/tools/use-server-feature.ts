import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';

/** Whether Planet can be used: still asking, off with words that say why, or on at a server address. */
export type Connection =
  { kind: 'checking' } | { kind: 'off'; words: string } | { kind: 'on'; address: string };

/** Asks the server once whether Planet is on, and again each time `checkAgain` is called. */
export function useServerFeature(api: PluginApi): {
  connection: Connection;
  checkAgain: () => void;
} {
  const [connection, setConnection] = useState<Connection>({ kind: 'checking' });
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    let isShown = true;
    const serverCheck = api.services.get<ServerCheckService>('server-check');
    void serverCheck.checkFeature('planet').then((check) => {
      if (!isShown) return;
      if (check.isOn) setConnection({ kind: 'on', address: check.address });
      else setConnection({ kind: 'off', words: serverCheck.whyOff(check.reason) });
    });
    return () => {
      isShown = false;
    };
  }, [api, asks]);
  return {
    connection,
    checkAgain: () => {
      setConnection({ kind: 'checking' });
      setAsks((count) => count + 1);
    },
  };
}
