import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import type * as RunAsks from './run-asks.ts';

// Asks the AI many real things through a running server and scores what happened: see README.md here.
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { again: { type: 'boolean', default: false } },
});

// The app reads its server's address from this, as in a build.
process.env.VITE_RBS_SERVER ??= 'http://127.0.0.1:8787';

// Vite reads the app's files here as it does for the page: the plugin list, words and styles need it.
const vite = await createServer({
  root: new URL('..', import.meta.url).pathname,
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
// A checked boundary: this is that file.
const { runAsks } = (await vite.ssrLoadModule('/ask-check/run-asks.ts')) as typeof RunAsks;
await runAsks({
  only: positionals.join(' '),
  answersFile: join(tmpdir(), 'ask-check-answers.json'),
  isAgain: values.again,
});
await vite.close();
