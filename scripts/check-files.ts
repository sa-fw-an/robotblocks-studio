import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const GRAB_BAG_NAMES = ['utils', 'util', 'helpers', 'helper', 'common', 'manager', 'misc'];
const MAX_README_LINES = 150;
const OLD_APP_NAME = /music ?blocks|turtle ?blocks|sugar ?labs|\bv3\b|mbv3/i;
const CREDITS_FILE = 'NOTICE.md';
// The credits, and this check with its test, have to spell the names out.
const MAY_NAME_OLD_APP = [
  CREDITS_FILE,
  'scripts/check-files.ts',
  'scripts/tests/check-files.test.ts',
  'plugins/import-old-project/README.md',
];
// The importer of the old app's projects names that app to its users, and its tests keep two of its files.
const MAY_NAME_OLD_APP_FOLDERS = [
  'plugins/import-old-project/text/',
  'plugins/import-old-project/tests/files/',
];
const TEXT_FILE = /\.(ts|tsx|js|cjs|mjs|json|md|css|html|yaml|yml)$/;

// No grab-bag file names (13 §3.1).
export function findBadName(path: string): string | undefined {
  const nameParts = path.toLowerCase().split(/[/._-]/);
  const badPart = nameParts.find((part) => GRAB_BAG_NAMES.includes(part));
  if (badPart === undefined) return undefined;
  return `"${badPart}" is a grab-bag name: name the file after what it does`;
}

export function findLongReadme(fileText: string): string | undefined {
  const lineCount = fileText.trimEnd().split('\n').length;
  if (lineCount <= MAX_README_LINES) return undefined;
  return `README has ${lineCount} lines; keep it under ${MAX_README_LINES}`;
}

/** True for the few files that may name the old app: the credits, this check, and the old-project importer's words. */
export function mayNameOldApp(path: string): boolean {
  if (MAY_NAME_OLD_APP.includes(path)) return true;
  return MAY_NAME_OLD_APP_FOLDERS.some((folder) => path.startsWith(folder));
}

// The app stands on its own: only NOTICE.md, and the importer of its projects, names the project some files came from.
export function findOldAppName(fileText: string): string | undefined {
  const match = OLD_APP_NAME.exec(fileText);
  if (match === null) return undefined;
  return `names "${match[0]}": say the rule itself; credits belong in ${CREDITS_FILE}`;
}

function listFiles(): string[] {
  const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  });
  return output.split('\n').filter((path) => path !== '' && !path.startsWith('scripts/fixtures/'));
}

function checkFile(path: string): string | undefined {
  const badName = findBadName(path);
  if (badName !== undefined) return badName;
  if (!TEXT_FILE.test(path) || mayNameOldApp(path)) return undefined;
  const fileText = readFileSync(path, 'utf8');
  const oldAppName = findOldAppName(fileText);
  if (oldAppName !== undefined) return oldAppName;
  if (!path.endsWith('README.md')) return undefined;
  return findLongReadme(fileText);
}

function checkAllFiles(): void {
  for (const path of listFiles()) {
    const problem = checkFile(path);
    if (problem === undefined) continue;
    process.stderr.write(`${path}  ${problem}\n`);
    process.exitCode = 1;
  }
}

if (import.meta.main) checkAllFiles();
