import { readdirSync } from 'node:fs';
import type { HeadlessRender, PluginApi } from '@rbs/plugin-api';
import { readRows } from '../../../plugins/song-timeline/read-rows';
import type { Row } from '../../../plugins/song-timeline/read-rows';
import { readDefinitions } from '../../../plugins/song-timeline/song-blocks';
import { readSongTimes } from '../../../plugins/song-timeline/song-times';
import type { SongTimes } from '../../../plugins/song-timeline/song-times';
import { catalog } from '../src/catalog';
import { readExampleFile, readExampleList } from './example-base';
import { startExportBase } from './export-base';
import { readTestFile } from './test-base';
import type { TestBase } from './test-base';

/** The base with every plugin on, and the Song timeline's `api`. */
export type TimelineBase = { base: TestBase; api: PluginApi };

/** Every example of the app, and every project of the tests. */
export const PROJECTS = [
  ...readExampleList().map(({ file }) => ({ file, text: readExampleFile(file) })),
  ...readdirSync(new URL('projects', import.meta.url)).map((file) => ({
    file,
    text: readTestFile(`projects/${file}`),
  })),
];

export async function startTimelineBase(): Promise<TimelineBase> {
  const names = catalog.map((entry) => entry.info.name);
  const { base } = await startExportBase('no-blocks.json', names);
  return { base, api: base.kernel.apiFor('song-timeline') };
}

/** The rows as the open tool shows them once the song has been read. */
export async function readSong(api: PluginApi): Promise<{ times: SongTimes; rows: Row[] }> {
  const times = await readSongTimes(api);
  const definitions = readDefinitions(api.blocks);
  return { times, rows: readRows({ project: api.program.read(), definitions, times }) };
}

/** What a run plays and draws, and when, up to a minute. */
export function renderSong(api: PluginApi): Promise<HeadlessRender> {
  const options = { seed: 1, maxTime: 60, maxBlocks: 200_000 };
  return api.engine.renderHeadless(api.program.read(), options);
}
