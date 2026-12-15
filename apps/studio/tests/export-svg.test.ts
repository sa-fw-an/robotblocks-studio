import { exportProject } from '@rbs/app';
import type { ExportParts } from '@rbs/app';
import { expect, test } from 'vitest';
import { openProject, readTestFile, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// Each project file, and the title that names its export. The SVG must match its golden file byte for byte.
const GOLDEN_PROJECTS = [
  ['two-squares', 'Two squares'],
  ['svg-shapes', 'Filled shapes'],
  ['svg-clear', 'Clear and scroll'],
];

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

async function exportSvg(projectName: string): Promise<{ fileName: string; text: string }> {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'export-svg']);
  openProject(base, readTestFile(`projects/${projectName}.json`));
  const file = await exportProject(exportParts(base), 'export-svg.svg', 'Untitled');
  if (file === undefined) throw new Error('The SVG exporter saved nothing');
  return { fileName: file.fileName, text: new TextDecoder().decode(file.bytes) };
}

test.each(GOLDEN_PROJECTS)(
  '"Each exporter matches its golden file for a fixed set of projects": %s.svg',
  async (projectName, title) => {
    const file = await exportSvg(projectName);

    expect(file.fileName).toBe(`${title}.svg`);
    expect(file.text).toBe(readTestFile(`export-svg/${projectName}.svg`));
  },
);
