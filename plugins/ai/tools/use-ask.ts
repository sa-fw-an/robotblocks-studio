import { useState } from 'react';
import type { PlainObject, PluginApi } from '@rbs/plugin-api';
import { askAi } from '../ask-ai';

/** Where one question to an AI route is: not asked yet, waiting, answered, or failed with words that say why. */
export type Asking =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'answered'; answer: PlainObject }
  | { kind: 'problem'; words: string };

/** One question at a time to an AI route, like `/ai/debug`, and where it is now. */
export function useAsk(api: PluginApi, route: string) {
  const [asking, setAsking] = useState<Asking>({ kind: 'idle' });
  const ask = (body: PlainObject) => {
    setAsking({ kind: 'asking' });
    void askAi(api, route, body).then((result) => {
      setAsking(
        result.isAnswered
          ? { kind: 'answered', answer: result.answer }
          : { kind: 'problem', words: result.words },
      );
    });
  };
  return { asking, ask };
}
