import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LINK = /https?:\/\/[^\s"'`<>()\\]+/g;
const TEXT_FILE = /\.(html|js|css|json|webmanifest|svg|txt)$/;

// Addresses that are only words or names inside a file, never something the app fetches (10 §4).
const ALLOWED_STARTS = [
  'http://www.w3.org/', // SVG and XML namespace names
  'https://react.dev/errors/', // React's error messages
  'https://github.com/Tonejs/Tone.js/wiki/', // a Tone.js warning message
  'https://bit.ly/wb-precache', // a Workbox error message
  'https://www.webmproject.org/vp9/mp4/', // a mediabunny error message
  'https://aomediacodec.github.io/av1-isobmff/', // a mediabunny error message
  'https://www.w3.org/TR/webcodecs-', // mediabunny's error messages about codec names
];

/** Every outside address in a built file that is not on the allow list. */
export function findOutsideLinks(fileText: string): string[] {
  const links = fileText.match(LINK) ?? [];
  return links.filter((link) => !ALLOWED_STARTS.some((start) => link.startsWith(start)));
}

function listTextFiles(folder: string): string[] {
  const entries = readdirSync(folder, { recursive: true, encoding: 'utf8' });
  return entries.filter((entry) => TEXT_FILE.test(entry)).map((entry) => join(folder, entry));
}

// Run after the build: `node scripts/check-outside-links.ts apps/studio/dist`.
function checkFolder(folder: string): void {
  for (const path of listTextFiles(folder)) {
    for (const link of findOutsideLinks(readFileSync(path, 'utf8'))) {
      process.stderr.write(`${path}  links outside the app: ${link}\n`);
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) checkFolder(process.argv[2] ?? 'dist');
