import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { convertV3Project } from './v3-examples/convert-v3-project.ts';
import type { ConvertedProject } from './v3-examples/convert-v3-project.ts';
import { readV3Blocks } from './v3-examples/read-v3-file.ts';

// Turns v3's example projects into ours, once, on a developer's computer: the app never opens v3 files (05 §7.1).
// Run: node scripts/convert-v3-examples.ts <path to mbv3>

const EXAMPLES_FOLDER = 'apps/studio/examples';
const LIST_FILE = 'examples.json';
const ASSETS_FOLDER = 'assets';
// Where v3 keeps its examples, and how our file names and titles mark the Turtle Blocks ones.
const SOURCES = [
  { folder: 'examples', slugPrefix: '', titlePrefix: '' },
  { folder: 'TurtleDocs/examples', slugPrefix: 'turtle-', titlePrefix: 'Turtle Blocks: ' },
];
const PROJECT_FILE = /\.(tb|html)$/;

/** One converted example, as the list file holds it. */
type ListedExample = { file: string; title: string; from: string; unsupported: string[] };

function slugFor(fileName: string): string {
  return fileName
    .replace(PROJECT_FILE, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}

function titleFor(fileName: string): string {
  const words = fileName.replace(PROJECT_FILE, '').replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// An example's pictures sit beside it at their path in the project, like assets/a1.png; examples share equal files.
function writeExample(slug: string, converted: ConvertedProject): void {
  writeFileSync(join(EXAMPLES_FOLDER, `${slug}.json`), `${JSON.stringify(converted.project)}\n`);
  for (const [path, bytes] of converted.assetFiles)
    writeFileSync(join(EXAMPLES_FOLDER, path), bytes);
}

function reportLine(from: string, converted: ConvertedProject): string {
  const unsupported = [...converted.unsupported].map(([name, count]) => `${name}×${String(count)}`);
  return `${from}\t${String(converted.blockCount)}\t${unsupported.join(' ')}\n`;
}

function convertFolder(
  v3Folder: string,
  source: (typeof SOURCES)[number],
  listed: ListedExample[],
): void {
  const fileNames = readdirSync(join(v3Folder, source.folder)).filter((name) =>
    PROJECT_FILE.test(name),
  );
  for (const fileName of fileNames.toSorted()) {
    const slug = source.slugPrefix + slugFor(fileName);
    if (listed.some((example) => example.file === `${slug}.json`)) continue;
    const from = `${source.folder}/${fileName}`;
    const blocks = readV3Blocks(fileName, readFileSync(join(v3Folder, from), 'utf8'));
    const title = source.titlePrefix + titleFor(fileName);
    const converted = convertV3Project(blocks, `p_example_${slug}`, title);
    if (converted.blockCount === 0) continue;
    writeExample(slug, converted);
    process.stdout.write(reportLine(from, converted));
    listed.push({
      file: `${slug}.json`,
      title,
      from,
      unsupported: [...converted.unsupported.keys()].toSorted(),
    });
  }
}

// The old project files and pictures go, so an example v3 no longer has goes too; CREDITS.md stays.
function removeOldExamples(): void {
  rmSync(join(EXAMPLES_FOLDER, ASSETS_FOLDER), { recursive: true, force: true });
  mkdirSync(join(EXAMPLES_FOLDER, ASSETS_FOLDER), { recursive: true });
  for (const name of readdirSync(EXAMPLES_FOLDER).filter((file) => file.endsWith('.json'))) {
    rmSync(join(EXAMPLES_FOLDER, name));
  }
}

function convertAll(v3Folder: string): void {
  removeOldExamples();
  const listed: ListedExample[] = [];
  for (const source of SOURCES) convertFolder(v3Folder, source, listed);
  const sorted = listed.toSorted((first, second) => first.title.localeCompare(second.title));
  writeFileSync(join(EXAMPLES_FOLDER, LIST_FILE), `${JSON.stringify(sorted)}\n`);
  execFileSync('pnpm', ['exec', 'prettier', '--write', `${EXAMPLES_FOLDER}/*.json`], {
    stdio: 'ignore',
  });
}

const v3Folder = process.argv[2];
if (import.meta.main && v3Folder !== undefined) convertAll(v3Folder);
if (import.meta.main && v3Folder === undefined) {
  process.stderr.write(`Run: node scripts/${basename(import.meta.filename)} <path to mbv3>\n`);
  process.exitCode = 1;
}
