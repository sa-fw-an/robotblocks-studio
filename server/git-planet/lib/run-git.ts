import { execFile } from 'node:child_process';
import { devNull, tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { httpError } from './http-error.ts';

const runFile = promisify(execFile);
// The biggest save, as git prints it, fits well inside this.
const MOST_OUTPUT_BYTES = 50_000_000;
// Every git call here takes well under a second; one that hangs is stopped.
const LONGEST_RUN_MS = 20_000;
// Each git is a program of its own, so only a few run at once and the rest wait their turn.
const MOST_AT_ONCE = 8;
const MOST_WAITING = 500;

let running = 0;
const waiting: (() => void)[] = [];

/** All git gets to see: never the server's keys, and none of this computer's own git settings or hooks. */
export function gitEnvironment(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    HOME: tmpdir(),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: devNull,
    GIT_TERMINAL_PROMPT: '0',
    GIT_ALLOW_PROTOCOL: 'file:https',
    ...extra,
  };
}

async function waitForTurn(): Promise<void> {
  if (running < MOST_AT_ONCE) {
    running += 1;
    return;
  }
  if (waiting.length >= MOST_WAITING) throw httpError(503, 'Too much git work at once');
  // The one that ends hands its place over, so the count of running stays the same.
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function endTurn(): void {
  const next = waiting.shift();
  if (next === undefined) running -= 1;
  else next();
}

/** Runs git with these arguments and gives back what it printed, as bytes. */
export async function runGit(args: string[], extra: NodeJS.ProcessEnv = {}): Promise<Buffer> {
  await waitForTurn();
  try {
    const { stdout } = await runFile('git', ['-c', `core.hooksPath=${devNull}`, ...args], {
      encoding: 'buffer',
      env: gitEnvironment(extra),
      maxBuffer: MOST_OUTPUT_BYTES,
      timeout: LONGEST_RUN_MS,
    });
    return stdout;
  } finally {
    endTurn();
  }
}
