import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { ExporterDefinition, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { exportProject } from '../src/index';
import type { ExportParts } from '../src/index';
import { makeToyProject } from './editor-test-base';

// Writes what the App hands the exporter: the blocks picture and the play-only page.
const BOTH: ExporterDefinition = {
  name: 'both',
  label: 'paper.both',
  extension: 'txt',
  mimeType: 'text/plain',
  run: async (_project, ctx) => `${ctx.blocksPicture()}\n${await ctx.playerPage()}`,
};

// Names its file itself, not after the project title.
const NAMED: ExporterDefinition = {
  name: 'named',
  label: 'paper.named',
  extension: 'txt',
  mimeType: 'text/plain',
  fileName: (project) => `${project.title} for class`,
  run: () => Promise.resolve('words'),
};

const UNWATCHED = { showProgress: () => undefined, signal: new AbortController().signal };

async function startPaper() {
  const info = {
    name: 'paper',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: 'paper.title',
    description: 'paper.description',
    needs: [],
  };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve({ exporters: [BOTH, NAMED] }) }],
    chosen: ['paper'],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

function makeParts(kernel: ExportParts['kernel'], project: Project): ExportParts {
  return {
    kernel,
    readProject: () => project,
    lastSeed: () => undefined,
    whileExporting: (work) => work(),
    blocksPicture: () => '<svg>blocks</svg>',
    playerPage: (pageProject) => Promise.resolve(`<html>${pageProject.title}</html>`),
  };
}

test('an exporter gets the blocks picture and the play-only page of the project being exported', async () => {
  const kernel = await startPaper();
  const project = { ...makeToyProject({}, []), title: 'Song' };

  const file = await exportProject(makeParts(kernel, project), 'paper.both', 'Untitled', UNWATCHED);

  expect(await file?.contents.text()).toBe('<svg>blocks</svg>\n<html>Song</html>');
});

test('an exporter without a file name names the file after the project title', async () => {
  const kernel = await startPaper();
  const project = { ...makeToyProject({}, []), title: 'Song' };

  const file = await exportProject(makeParts(kernel, project), 'paper.both', 'Untitled', UNWATCHED);

  expect(file?.fileName).toBe('Song.txt');
});

test('an exporter that gives a file name names the file with it', async () => {
  const kernel = await startPaper();
  const project = { ...makeToyProject({}, []), title: 'Song' };

  const file = await exportProject(
    makeParts(kernel, project),
    'paper.named',
    'Untitled',
    UNWATCHED,
  );

  expect(file?.fileName).toBe('Song for class.txt');
});
