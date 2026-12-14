import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../../server-check/services';

/** Whether the AI tools can be used now: still checking, on, or off with words that say why. */
export type AiCheck = { kind: 'checking' } | { kind: 'on' } | { kind: 'off'; words: string };

/** Asks once, when a tool opens, whether the server has the ai feature. */
export function useAiCheck(api: PluginApi): AiCheck {
  const [check, setCheck] = useState<AiCheck>({ kind: 'checking' });
  useEffect(() => {
    // Closing the window makes this answer too late to show.
    let isLatest = true;
    const serverCheck = api.services.get<ServerCheckService>('server-check');
    void serverCheck.checkFeature('ai').then((found) => {
      if (!isLatest) return;
      setCheck(
        found.isOn ? { kind: 'on' } : { kind: 'off', words: serverCheck.whyOff(found.reason) },
      );
    });
    return () => {
      isLatest = false;
    };
  }, [api]);
  return check;
}
