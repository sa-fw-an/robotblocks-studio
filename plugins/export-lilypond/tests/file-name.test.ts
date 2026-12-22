import type { ExportCtx, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { lilypondSettings } from '../lilypond-settings';
import { startWithOnlyItsNeeds } from './start-lilypond';

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: 'Song',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

// The Export menu's name for the file, with the file name setting set to `typed`.
async function exportedName(typed: string): Promise<string | undefined> {
  const kernel = await startWithOnlyItsNeeds();
  const api = kernel.apiFor('export-lilypond');
  const fileNameSetting = lilypondSettings.find((setting) => setting.name === 'fileName');
  if (fileNameSetting === undefined) throw new Error('There is no file name setting');
  api.settings.change(fileNameSetting, typed);
  const ctx: ExportCtx = {
    api,
    render: () => Promise.reject(new Error('A file name needs no render')),
    blocksPicture: () => '',
    playerPage: () => Promise.resolve(''),
    showProgress: () => undefined,
    signal: new AbortController().signal,
  };
  return kernel.registry.exporters.get('export-lilypond.lilypond')?.fileName?.(PROJECT, ctx);
}

test('the file is named with the file name from Settings', async () => {
  expect(await exportedName('Spring concert')).toBe('Spring concert');
});

test('an empty file name names the file after the project title', async () => {
  expect(await exportedName('  ')).toBe('Song');
});

test('a typed .ly is left off, since the base adds the extension', async () => {
  expect(await exportedName('concert.ly')).toBe('concert');
});
