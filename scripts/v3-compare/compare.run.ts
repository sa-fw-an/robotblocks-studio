import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '@playwright/test';
import type { Browser } from '@playwright/test';
import { writeWav } from '../../plugins/export-wav/wav-file.ts';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';
import type { Plain } from '../v3-examples/read-v3-file.ts';
import { compareCases } from './cases.ts';
import type { CompareCase } from './cases.ts';
import { measureSound } from './measure.ts';
import type { Sound, SoundMeasure } from './measure.ts';
import { recordOurs, recordV3 } from './players.ts';
import { writeReport } from './report.ts';
import type { CaseResult } from './report.ts';
import { tapSpeakers } from './tap.ts';
import { MBV3_FOLDER, OURS_URL, REPORT_FOLDER, V3_URL } from './settings.ts';

// Plays each program in v3 and in our built app and writes report.md, plus a WAV of each recording.
// A dev tool, never part of the checks. Run: pnpm build, then npx playwright test -c scripts/v3-compare

// Each program plays twice in each app, plus page loads.
const CASE_TIMEOUT_MS = 180_000;
// Only the programs whose names hold one of these comma-separated parts.
const ONLY = (process.env.V3_COMPARE_ONLY ?? '').split(',');
// Also plays ours with the limiter passing sound unchanged, to show what the limiter costs.
const isLimiterChecked = process.env.V3_COMPARE_LIMITER === '1';
// Measures the WAV files of an earlier run again, without playing.
const isRemeasuring = process.env.V3_COMPARE_REMEASURE === '1';
const MEASURES_FOLDER = join(REPORT_FOLDER, 'measures');
const WAV_HEADER_BYTES = 44;
const WAV_RATE_BYTE = 24;
const WAV_FULL_SCALE = 32768;

type Recording = 'v3' | 'ours' | 'ours-no-limiter';

function toOurProject(compareCase: CompareCase): Plain {
  const blocks = readV3Blocks('compare.tb', JSON.stringify(compareCase.v3Blocks));
  const { project } = convertV3Project(blocks, 'p_v3_compare', compareCase.name);
  const text = JSON.stringify(project);
  const swap = compareCase.ourInstrument;
  // A checked boundary: our own converter's project, written back as it was.
  return JSON.parse(
    swap === undefined ? text : text.replaceAll(`"${swap.from}"`, `"${swap.to}"`),
  ) as Plain;
}

function fileName(compareCase: CompareCase): string {
  return compareCase.name.replace(/[^a-z0-9]+/gi, '-');
}

function wavFile(compareCase: CompareCase, kind: Recording): string {
  return join(REPORT_FOLDER, `${fileName(compareCase)}-${kind}.wav`);
}

// Reads back a WAV file that `record` wrote: 16-bit, one channel, after a 44-byte header.
function readWav(file: string): Sound {
  const bytes = readFileSync(file);
  const samples = new Float32Array((bytes.length - WAV_HEADER_BYTES) / 2);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = bytes.readInt16LE(WAV_HEADER_BYTES + index * 2) / WAV_FULL_SCALE;
  }
  return { sampleRate: bytes.readUInt32LE(WAV_RATE_BYTE), samples };
}

async function record(browser: Browser, compareCase: CompareCase, kind: Recording): Promise<Sound> {
  if (isRemeasuring) return readWav(wavFile(compareCase, kind));
  const page = await browser.newPage();
  await tapSpeakers(page, kind === 'ours-no-limiter');
  const sound =
    kind === 'v3'
      ? await recordV3(page, V3_URL, compareCase.v3Blocks)
      : await recordOurs(page, OURS_URL, toOurProject(compareCase));
  await page.close();
  const wav = writeWav({ sampleRate: sound.sampleRate, channels: [sound.samples] });
  writeFileSync(wavFile(compareCase, kind), wav);
  return sound;
}

// Each program's measures are kept in a file, so the report holds every program measured so far,
// even after a failed program restarts the test worker.
function rewriteReport(cases: CompareCase[]): void {
  const results = cases.flatMap((compareCase) => {
    const file = join(MEASURES_FOLDER, `${fileName(compareCase)}.json`);
    // A checked boundary: written by this file just below.
    return existsSync(file) ? [JSON.parse(readFileSync(file, 'utf8')) as CaseResult] : [];
  });
  writeFileSync(join(REPORT_FOLDER, 'report.md'), writeReport(results));
}

const cases = compareCases(MBV3_FOLDER).filter((each) =>
  ONLY.some((part) => each.name.includes(part)),
);

for (const compareCase of cases) {
  test(compareCase.name, async ({ browser }) => {
    test.setTimeout(CASE_TIMEOUT_MS);
    mkdirSync(MEASURES_FOLDER, { recursive: true });
    const measure = async (kind: Recording): Promise<SoundMeasure> =>
      measureSound(await record(browser, compareCase, kind), compareCase.noteCount);
    const result: CaseResult = {
      name: compareCase.name,
      v3: await measure('v3'),
      ours: await measure('ours'),
      oursNoLimiter: isLimiterChecked ? await measure('ours-no-limiter') : undefined,
    };
    writeFileSync(join(MEASURES_FOLDER, `${fileName(compareCase)}.json`), JSON.stringify(result));
    rewriteReport(cases);
  });
}
