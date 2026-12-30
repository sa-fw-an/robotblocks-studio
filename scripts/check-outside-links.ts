import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// A link's name starts with a letter, a digit or `[`, so the words "starts with https://." name no link.
const LINK = /https?:\/\/[a-zA-Z0-9[][^\s"'`<>()\\]*/g;
// A server on this computer at any port, which the page policy allows. The port must end the name,
// so `http://localhost:1@other.test` (a link to other.test) is still caught.
const THIS_COMPUTER = /^http:\/\/(localhost|127\.0\.0\.1):(\d+|\*)(?![\w@:-])/;
const TEXT_FILE = /\.(html|js|css|json|webmanifest|svg|txt)$/;

// Addresses that are only words or names inside a file, never something the app fetches.
const ALLOWED_STARTS = [
  'http://www.w3.org/', // SVG and XML namespace names
  'https://react.dev/errors/', // React's error messages
  'https://github.com/Tonejs/Tone.js/wiki/', // a Tone.js warning message
  'https://bit.ly/wb-precache', // a Workbox error message
  'https://www.webmproject.org/vp9/mp4/', // a mediabunny error message
  'https://aomediacodec.github.io/av1-isobmff/', // a mediabunny error message
  'https://www.w3.org/TR/webcodecs-', // mediabunny's error messages about codec names
  'http://www.magenta.gr', // the maker's address, in the licence words inside the intro's title font
  'http://www.ellak.gr/fonts/MgOpen/license.html', // the licence's address, inside the same font
];

/** Every outside address in a built file that is not on the allow list, or one the app is built with. */
export function findOutsideLinks(fileText: string, builtWith: readonly string[] = []): string[] {
  // The page's policy names only the origin, like https://server.example, so that is what is allowed.
  const origins = builtWith
    .filter((link) => URL.canParse(link))
    .map((link) => new URL(link).origin);
  const allowed = [...ALLOWED_STARTS, ...origins];
  const links = fileText.match(LINK) ?? [];
  return links.filter(
    (link) => !THIS_COMPUTER.test(link) && !allowed.some((start) => link.startsWith(start)),
  );
}

function listTextFiles(folder: string): string[] {
  const entries = readdirSync(folder, { recursive: true, encoding: 'utf8' });
  return entries.filter((entry) => TEXT_FILE.test(entry)).map((entry) => join(folder, entry));
}

// Run after the build: `node scripts/check-outside-links.ts apps/studio/dist`.
// The app's build passes `--env-file-if-exists=.env.local`, so the server's address and the app's own, set there or by the shell, are allowed.
function checkFolder(folder: string): void {
  const { VITE_RBS_SERVER = '', VITE_RBS_SITE = '' } = process.env;
  for (const path of listTextFiles(folder)) {
    const fileText = readFileSync(path, 'utf8');
    for (const link of findOutsideLinks(fileText, [VITE_RBS_SERVER, VITE_RBS_SITE])) {
      process.stderr.write(`${path}  links outside the app: ${link}\n`);
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) checkFolder(process.argv[2] ?? 'dist');
