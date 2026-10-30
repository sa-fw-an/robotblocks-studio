import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { findProjectText, readV3Blocks } from '../v3-examples/read-v3-file.ts';
import { readLiteral } from '../v3-examples/v3-literals.ts';
import { EXAMPLES_FOLDER, OURS_FOLDER, slugOf } from './example-record.ts';
import type { HeardNote, OurRecord } from './example-record.ts';
import { writeExampleReport } from './example-report.ts';
import type { ExampleResult } from './example-report.ts';
import { scoreExample } from './example-score.ts';
import { diffPictures } from './picture-diff.ts';
import type { PictureDiff } from './picture-diff.ts';
import { MBV3_FOLDER, V3_URL } from './settings.ts';
import { recordV3Example } from './v3-example-player.ts';
import type { V3Record } from './v3-example-player.ts';

// Plays every example in v3 and compares it with ours, as examples-record.run.ts recorded it. A dev tool,
// never in the checks. Run: npx playwright test -c scripts/v3-compare examples.run.ts --workers 3

const ONLY = (process.env.V3_COMPARE_ONLY ?? '').split(',');
const CASE_TIMEOUT_MS = 120_000;
const RESULTS_FOLDER = join(EXAMPLES_FOLDER, 'results');
const PICTURES_FOLDER = join(EXAMPLES_FOLDER, 'pictures');
const V3_FOLDER = process.env.V3_COMPARE_V3 ?? join(EXAMPLES_FOLDER, 'v3');
const LIST_FILE = 'apps/studio/examples/examples.json';
// v3 blocks that read the mouse, the keyboard, a typed answer or the microphone: a run with nobody there differs.
const INPUT_BLOCKS = new Set([
  'input',
  'inputvalue',
  'pitchness',
  'loudness',
  'myclick',
  'mycursorover',
  'mycursorout',
  'mycursordown',
  'mycursorup',
  'mousex',
  'mousey',
  'mousebutton',
  'keyboard',
]);
// v3 blocks whose value changes from run to run.
const CHANCE_BLOCKS = new Set(['random', 'oneOf', 'time']);

type ListedExample = { file: string; title: string; from: string };

function readList(): ListedExample[] {
  // A checked boundary: the converter wrote this file in this shape.
  return JSON.parse(readFileSync(LIST_FILE, 'utf8')) as ListedExample[];
}

// v3 names instruments as its menus do, like `kick drum`; ours as the converter writes them, like `kick`.
function toOurNames(notes: HeardNote[]): HeardNote[] {
  return notes.map((note) => {
    const kind = note.hz === null ? 'drumname' : 'voicename';
    const literal = readLiteral(kind, note.instrument);
    const name = typeof literal === 'string' ? literal : note.instrument;
    return { ...note, instrument: name.slice(name.indexOf('.') + 1) };
  });
}

function writePng(file: string, dataUrl: string): void {
  writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

// v3 never changes, so each example's v3 run is kept and used again. Delete V3_FOLDER to play v3 again.
function keptV3Record(slug: string): V3Record | undefined {
  const path = join(V3_FOLDER, `${slug}.json`);
  // A checked boundary: written by keepV3Record below.
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as V3Record) : undefined;
}

function keepV3Record(slug: string, record: V3Record): void {
  mkdirSync(V3_FOLDER, { recursive: true });
  writeFileSync(join(V3_FOLDER, `${slug}.json`), JSON.stringify(record));
}

// When v3 ran out of time it got less far than ours, so our drawing at each second is tried too.
async function closestPicture(page: Page, v3: V3Record, ours: OurRecord): Promise<PictureDiff> {
  if (v3.png === '') return UNREADABLE;
  const svgs = v3.isFinished ? [ours.svg] : [ours.svg, ...ours.earlierSvgs];
  let closest: PictureDiff | undefined;
  for (const oursSvg of svgs) {
    const diff = await diffPictures(page, { v3Png: v3.png, oursSvg });
    if (closest === undefined || diff.shapeShare < closest.shapeShare) closest = diff;
  }
  if (closest === undefined) throw new Error('No drawing to compare');
  return closest;
}

// v3's canvas could not be read, so the drawings are not compared.
const UNREADABLE: PictureDiff = {
  v3Ink: 0,
  oursInk: 0,
  shapeShare: 0,
  v3OnlyShare: 0,
  colorShare: 0,
  sideBySide: '',
};

function rewriteReport(examples: ListedExample[]): void {
  const results = examples.flatMap(({ file }) => {
    const path = join(RESULTS_FOLDER, `${slugOf(file)}.json`);
    // A checked boundary: written by this file below.
    return existsSync(path) ? [JSON.parse(readFileSync(path, 'utf8')) as ExampleResult] : [];
  });
  writeFileSync(join(EXAMPLES_FOLDER, 'report.md'), writeExampleReport(results));
}

test.describe.configure({ mode: 'parallel' });

const examples = readList().filter((each) => ONLY.some((part) => each.file.includes(part)));

for (const example of examples) {
  test(example.title, async ({ browser }) => {
    test.setTimeout(CASE_TIMEOUT_MS);
    mkdirSync(RESULTS_FOLDER, { recursive: true });
    mkdirSync(PICTURES_FOLDER, { recursive: true });
    const slug = slugOf(example.file);
    // A checked boundary: written by examples-record.run.ts.
    const ours = JSON.parse(readFileSync(join(OURS_FOLDER, `${slug}.json`), 'utf8')) as OurRecord;
    const v3File = readFileSync(join(MBV3_FOLDER, example.from), 'utf8');
    const v3Text = findProjectText(example.from, v3File);
    const v3Names = new Set(readV3Blocks(example.from, v3File).map((block) => block.name));
    const page = await browser.newPage({
      viewport: { width: 1200, height: 900 },
      deviceScaleFactor: 1,
    });
    const v3 = keptV3Record(slug) ?? (await recordV3Example(page, V3_URL, v3Text));
    keepV3Record(slug, v3);
    const pictures = await closestPicture(page, v3, ours);
    await page.close();
    const scored = scoreExample({
      v3: { ...v3, notes: toOurNames(v3.notes) },
      ours,
      pictures,
      needsInput: [...v3Names].some((name) => INPUT_BLOCKS.has(name)),
    });
    if (scored.drawing !== 'same')
      writePng(join(PICTURES_FOLDER, `${slug}.png`), pictures.sideBySide);
    const result: ExampleResult = {
      file: example.file,
      title: example.title,
      isRandom: [...v3Names].some((name) => CHANCE_BLOCKS.has(name)),
      placeholders: ours.placeholders,
      shapeShare: pictures.shapeShare,
      colorShare: pictures.colorShare,
      scored,
    };
    writeFileSync(join(RESULTS_FOLDER, `${slug}.json`), JSON.stringify(result));
    rewriteReport(examples);
  });
}
