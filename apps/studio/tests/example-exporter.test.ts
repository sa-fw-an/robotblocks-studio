import { exportProject } from '@rbs/app';
import type { ExportParts } from '@rbs/app';
import { expect, test } from 'vitest';
import { SAMPLE_PLUGIN } from './example-exporter';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';
import type { TestBase } from './test-base';

async function startWithSquares(): Promise<TestBase> {
  const sample = makeTestPlugin('sample', [], SAMPLE_PLUGIN);
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sample'], [sample]);
  openProject(base, readTestFile('projects/two-squares.json'));
  return base;
}

// The parts the App's Export… action hands over, joined to the real base.
function exportParts(base: TestBase): ExportParts {
  return {
    kernel: base.kernel,
    readProject: () => base.program.read(),
    lastSeed: () => 1,
    whileExporting: (work) => {
      base.engine.stop();
      return work();
    },
    blocksPicture: () => '',
    playerPage: () => Promise.resolve(''),
  };
}

// The example exporter always has bookings to save.
async function exportBookings(base: TestBase) {
  const file = await exportProject(exportParts(base), 'sample.bookings', 'Untitled');
  if (file === undefined) throw new Error('The example exporter saved nothing');
  return file;
}

function decode(bytes: Uint8Array): string[] {
  return new TextDecoder().decode(bytes).trimEnd().split('\n');
}

test('the example exporter writes the bookings of a headless render as text, named after the project', async () => {
  const base = await startWithSquares();

  const file = await exportBookings(base);

  const lines = decode(file.bytes);
  expect(file.fileName).toBe('Two squares.txt');
  expect(file.type).toBe('text/plain');
  expect(lines.filter((line) => line.includes(' stage.drawing '))).toHaveLength(8);
  expect(lines.some((line) => line.includes(' stage.sprite '))).toBe(true);
  expect(lines.every((line) => /^\d+\.\d{3} stage\./.test(line))).toBe(true);
});

test('the same project exports the same bookings every time, and its run stays as it was', async () => {
  const base = await startWithSquares();
  const projectBefore = base.program.read();

  const first = await exportBookings(base);
  const again = await exportBookings(base);

  expect(decode(again.bytes)).toEqual(decode(first.bytes));
  expect(base.program.read()).toBe(projectBefore);
  expect(base.engine.status()).toBe('stopped');
});
