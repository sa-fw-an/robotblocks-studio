import { readFileSync } from 'node:fs';
import { BUILT_SERVER } from './server-page';

const APP_PAGE = new URL('../dist/index.html', import.meta.url);

/** Stops the run when the app was built without the tests' server address, which the built page's policy names. */
export default function checkBuild(): void {
  if (readFileSync(APP_PAGE, 'utf8').includes(BUILT_SERVER)) return;
  throw new Error('Build the app for the browser tests first: pnpm build:e2e');
}
