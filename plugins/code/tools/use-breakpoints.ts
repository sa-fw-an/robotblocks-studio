import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { toggleBreakpoint } from '../breakpoints';
import type { CodeConsole } from './use-code-console';

/** The lines with a breakpoint, and a press that sets or clears one. A line that can't take one says why in the console. */
export function useBreakpoints(api: PluginApi, text: string, output: CodeConsole) {
  const [breakpoints, setBreakpoints] = useState<ReadonlySet<number>>(new Set());
  const toggle = (line: number) => {
    const result = toggleBreakpoint(text, line, breakpoints);
    setBreakpoints(result.breakpoints);
    if (result.problem === undefined) return;
    const words = api.text.find(result.problem).replace('{line}', String(line));
    output.add({ kind: 'note', words, line });
  };
  return { breakpoints, toggle };
}
