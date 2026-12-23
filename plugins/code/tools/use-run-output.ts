import { useEffect, useRef } from 'react';
import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { CodeConsole } from './use-code-console';

/** The code line a block stands for, counted from 1, if the code shows it. */
export type LineOf = (block: BlockId) => number | undefined;

function blockIn(data: PlainValue): BlockId | undefined {
  return isPlainObject(data) && typeof data.block === 'string' ? data.block : undefined;
}

function textIn(data: PlainValue): string | undefined {
  return isPlainObject(data) && typeof data.text === 'string' ? data.text : undefined;
}

// A block from a run of edited code isn't in the project, so there is nothing to show for it.
function blockToShow(api: PluginApi, block: BlockId | undefined): BlockId | undefined {
  return block !== undefined && api.program.read().blocks[block] !== undefined ? block : undefined;
}

// A printed line starts with its code line when the code shows the print block.
function printedWords(api: PluginApi, text: string, line: number | undefined): string {
  if (line === undefined) return text;
  return api.text
    .find('console.printed')
    .replace('{line}', String(line))
    .replace('{text}', () => text);
}

/** While the tool is open, each run's printed words and block errors go to the console, with their code line. */
export function useRunOutput(api: PluginApi, lineOf: LineOf, output: CodeConsole): void {
  // The listeners stay for the life of the window, so they read the newest lines and console from here.
  const latest = useRef({ lineOf, output });
  latest.current = { lineOf, output };
  useEffect(() => {
    const stops = [
      api.messages.on('run.started', () => {
        latest.current.output.clear();
        latest.current.output.add({ kind: 'note', words: api.text.find('console.running') });
      }),
      api.messages.on('logic.printed', ({ data }) => {
        const text = textIn(data);
        if (text === undefined) return;
        const block = blockIn(data);
        const line = block === undefined ? undefined : latest.current.lineOf(block);
        const words = printedWords(api, text, line);
        latest.current.output.add({ kind: 'printed', words, line, block: blockToShow(api, block) });
      }),
      api.messages.on('run.blockFailed', ({ data }) => {
        const block = blockIn(data);
        if (block === undefined) return;
        const line = latest.current.lineOf(block);
        const key = line === undefined ? 'console.failedNoLine' : 'console.failed';
        const words = api.text.find(key).replace('{line}', String(line));
        latest.current.output.add({ kind: 'problem', words, line, block: blockToShow(api, block) });
      }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
}
