import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { PluginFacts } from '../../../plugins/code/services';

// The app never imports the server, so the server reads what the app sends in a process of its own, as it does live.
const READER = fileURLToPath(new URL('../../../server/tests/check-app-words.ts', import.meta.url));
const MOST_BYTES = 50_000_000;

type SentWords = { plugins: PluginFacts[]; offPlugins: Omit<PluginFacts, 'blocks'>[] };
/** What the server read of each body, and what its check says of each program, '' for nothing. */
type ServerAnswer = { read: SentWords[]; problems: string[] };

export function askServer(bodies: SentWords[], codes: string[]): ServerAnswer {
  const answer = execFileSync('node', [READER], {
    input: JSON.stringify({ bodies, codes }),
    encoding: 'utf8',
    maxBuffer: MOST_BYTES,
  });
  // The file above writes exactly this.
  return JSON.parse(answer) as ServerAnswer;
}
