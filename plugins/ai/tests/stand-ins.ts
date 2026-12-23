import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts, CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import type { CodeService, PutWay } from '../../code/services';
import type { ImportedSong, ImportSongService, SongReader } from '../../import-song/services';
import type { FeatureCheck, ServerCheckService } from '../../server-check/services';
import type { PreviewStep, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import { MELODY } from './test-project';

/** The server address the stand-in server check gives when the ai feature is on. */
export const SERVER = 'http://server.test';

function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

// A plugin's tests may not import another plugin, so each need is a stand-in.
function serverCheckSaying(check: FeatureCheck): PluginContents {
  const service: ServerCheckService = {
    checkFeature: () => Promise.resolve(check),
    watchFeature: (_feature, show) => {
      show(check);
      return () => undefined;
    },
    whyOff: (reason) => `off because ${reason}`,
    // Like the real one, at the checked address: the test's stand-in fetch gives the answer.
    call: async (path, { body, waitMs, stop }) => {
      const address = check.isOn ? check.address : '';
      const sent = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) };
      try {
        const response = await fetch(`${address}${path}`, {
          ...sent,
          signal: AbortSignal.any([AbortSignal.timeout(waitMs), ...(stop ? [stop] : [])]),
        });
        const value: unknown = await response.json();
        if (response.ok) return { isOk: true, value };
        const hasError = typeof value === 'object' && value !== null && 'error' in value;
        return { isOk: false, error: hasError ? String(value.error) : 'no-answer' };
      } catch {
        return { isOk: false, error: 'no-answer' };
      }
    },
  };
  return {
    start: (api) => {
      api.services.provide('server-check', service);
    },
  };
}

// A stand-in ABC reader: a text with a K: line is a song of one part, anything else a problem.
const ABC_READER: SongReader = {
  extensions: ['.abc'],
  read: (bytes) =>
    new TextDecoder().decode(bytes).includes('K:')
      ? {
          songs: [
            {
              title: '',
              song: {
                changes: [],
                parts: [{ name: '', instrument: '', isDrums: false, notes: [] }],
              },
            },
          ],
        }
      : { problem: 'noTune' },
  findText: (key) => `the ABC reader says ${key}`,
  announce: () => undefined,
};

// Import Music's stand-in keeps each song added, so a test can see it.
function importSongKeeping(addedSongs: ImportedSong[]): PluginContents {
  const service: Pick<ImportSongService, 'listReaders' | 'addSong'> = {
    listReaders: () => [ABC_READER],
    addSong: (song) => addedSongs.push(song) > 0,
  };
  return {
    start: (api) => {
      api.services.provide('import-song', service);
    },
  };
}

/** What the code stand-in did: each program put in the project, and how. A program with `fly` in
 * it can't be read. */
export type CodeRecord = { puts: { code: string; way: PutWay }[] };

/** A fresh record for the code stand-in. */
export function newCodeRecord(): CodeRecord {
  return { puts: [] };
}

function codeKeeping(record: CodeRecord): PluginContents {
  const findProblem = (code: string) => (code.includes('fly') ? 'Line 2: no fly.' : undefined);
  const service: CodeService = {
    guide: () => 'THE GUIDE',
    write: () => 'THE PROJECT AS CODE',
    findProblem,
    tryOut: () => MELODY,
    put: (code, way) => {
      const problem = findProblem(code);
      if (problem === undefined) record.puts.push({ code, way });
      return problem;
    },
  };
  return {
    start: (api) => {
      api.services.provide('code', service);
    },
  };
}

/** A sound stand-in that keeps each tune preview it is asked to play, as its steps. */
function soundKeeping(previews: PreviewStep[][]): PluginContents {
  const service: Pick<SoundService, 'load' | 'playPreview'> = {
    load: () => Promise.resolve({ failed: [] }),
    playPreview: (steps) => {
      previews.push([...steps]);
      return () => undefined;
    },
  };
  return {
    start: (api) => {
      api.services.provide('sound', service);
    },
  };
}

/** What the stand-ins do: the server check's answer, the base parts, and where they keep what the
 * plugin asked of them. Each is optional. */
type AiStandIns = {
  check?: FeatureCheck;
  base?: BaseParts;
  // Each song Import Music is asked to add.
  addedSongs?: ImportedSong[];
  // Each program put in the project.
  codeRecord?: CodeRecord;
  // With it, a sound stand-in keeps each tune played.
  previews?: PreviewStep[][];
};

/** Starts the ai plugin with stand-ins for its needs. */
export function startAi(standIns: AiStandIns = {}) {
  const { previews } = standIns;
  // Sound is optional: only a test that plays a tune gives it.
  const sound = previews === undefined ? [] : [standIn('sound', soundKeeping(previews))];
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
      standIn('server-check', serverCheckSaying(standIns.check ?? { isOn: true, address: SERVER })),
      standIn('import-song', importSongKeeping(standIns.addedSongs ?? [])),
      standIn('import-abc', {}),
      standIn('code', codeKeeping(standIns.codeRecord ?? newCodeRecord())),
      ...sound,
    ],
    chosen: previews === undefined ? [info.name] : [info.name, 'sound'],
    base: standIns.base ?? makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}
