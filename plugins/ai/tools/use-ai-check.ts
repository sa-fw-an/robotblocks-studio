import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';

/** Whether the AI tools can be used now: still checking, on, or off with words that say why. */
export type AiCheck = { kind: 'checking' } | { kind: 'on' } | { kind: 'off'; words: string };

/** Whether the server has the ai feature, live: it changes when the connection opens, is lost or the address changes. */
export function useAiCheck(api: PluginApi): AiCheck {
  const [check, setCheck] = useState<AiCheck>({ kind: 'checking' });
  useEffect(() => {
    const serverCheck = api.services.get<ServerCheckService>('server-check');
    return serverCheck.watchFeature('ai', (found) => {
      setCheck(
        found.isOn ? { kind: 'on' } : { kind: 'off', words: serverCheck.whyOff(found.reason) },
      );
    });
  }, [api]);
  return check;
}
