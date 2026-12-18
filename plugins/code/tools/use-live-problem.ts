import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findCodeProblem } from '../make-blocks';
import type { LineProblem } from '../make-blocks';

// Long enough that the code is read once typing pauses, not on every key.
const CHECK_DELAY_MS = 600;

/** The first problem in the code being typed, read again once typing pauses. */
export function useLiveProblem(api: PluginApi, text: string): LineProblem | undefined {
  const [liveProblem, setLiveProblem] = useState<LineProblem | undefined>();
  useEffect(() => {
    const timer = setTimeout(() => {
      setLiveProblem(findCodeProblem(api, text));
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [api, text]);
  return liveProblem;
}
