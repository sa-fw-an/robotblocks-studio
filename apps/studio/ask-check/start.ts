import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import type * as AskList from './asks/ask-list.ts';
import type * as RunAsks from './run-asks.ts';

// Asks the AI many real things through a running server and scores what happened: see README.md here.
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { again: { type: 'boolean', default: false }, asks: { type: 'string' } },
});
const asksFile = values.asks && resolve(values.asks);

// The app reads its server's address from this, as in a build.
process.env.VITE_RBS_SERVER ??= 'http://127.0.0.1:8787';

// Ask reads the app's language from the page, and there is none here.
Object.assign(globalThis, { document: { documentElement: { lang: 'en' } } });

// Vite reads the app's files here as it does for the page: the plugin list, words and styles need it.
const vite = await createServer({
  root: new URL('..', import.meta.url).pathname,
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
// Checked boundaries: these are those files, and an asks file has the same shape.
const { runAsks } = (await vite.ssrLoadModule('/ask-check/run-asks.ts')) as typeof RunAsks;
const { ASK_GROUPS } = (await vite.ssrLoadModule(
  asksFile ?? '/ask-check/asks/ask-list.ts',
)) as typeof AskList;
await runAsks(ASK_GROUPS, positionals.join(' '), {
  // Another file of asks keeps its answers beside it.
  answersFile:
    asksFile?.replace(/\.ts$/, '-answers.json') ?? join(tmpdir(), 'ask-check-answers.json'),
  isAgain: values.again,
});
await vite.close();
