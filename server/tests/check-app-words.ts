import { readFileSync } from 'node:fs';
import { readOffPlugins, readPlugins, topMethodsOf } from '../ai/block-specs.ts';
import { codeProblem } from '../ai/code-check.ts';
import type { JsonValue } from '../json.ts';

// The app's tests run this file, since nothing outside the server imports it. It reads the bodies the app would send
// and its programs from the input, and writes what the server made of them.
type Sent = { bodies: JsonValue[]; codes: string[] };

const { bodies, codes } = JSON.parse(readFileSync(0, 'utf8')) as Sent;
const topMethods = topMethodsOf(readPlugins(bodies[0]));
const answer = {
  read: bodies.map((body) => ({ plugins: readPlugins(body), offPlugins: readOffPlugins(body) })),
  problems: codes.map((code) => codeProblem(code, topMethods) ?? ''),
};
process.stdout.write(JSON.stringify(answer));
