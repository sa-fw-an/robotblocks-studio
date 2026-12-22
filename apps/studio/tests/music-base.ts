import { createTestClock, runHeadless } from '@rbs/engine';
import type { CatalogEntry } from '@rbs/kernel';
import type { HitBooking, NoteBooking, SoundService } from '../../../plugins/sound/services';
import { catalog } from '../src/catalog';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import { makeTestPlugin, openProject, readTestFile } from './test-base';

// Ten minutes and a little more, so a 10-minute song is never cut short.
const MOST_SECONDS = 700;

/** What the fake sound service was asked to book. */
export type Bookings = { notes: NoteBooking[]; hits: HitBooking[] };

// A stand-in for the sound plugin that writes down every booking, so tests make no sound.
function makeRecordingSound(bookings: Bookings): CatalogEntry {
  const sound: SoundService = {
    registerInstrument: () => undefined,
    listInstruments: () => [],
    listTunedInstruments: () => [],
    load: () => Promise.resolve({ failed: [] }),
    play: (note) => bookings.notes.push(note),
    hit: (hit) => bookings.hits.push(hit),
    setMasterVolume: () => undefined,
    playNow: () => undefined,
    hitNow: () => undefined,
    silence: () => undefined,
    stopInstrument: () => undefined,
    holdNow: () => undefined,
    bendNow: () => undefined,
    releaseNow: () => undefined,
    playPreview: () => () => undefined,
  };
  return makeTestPlugin('sound', [], {
    start(api) {
      api.services.provide('sound', sound);
    },
  });
}

/** Runs a project file from `projects/` with the real logic and music plugins and a recording sound plugin, with no screen. */
export function runMusicProject(fileName: string, extraPlugins: CatalogEntry[] = []) {
  return runMusicText(readTestFile(`projects/${fileName}`), extraPlugins);
}

/** Runs project file text the same way, for projects a test builds itself. */
export async function runMusicText(projectText: string, extraPlugins: CatalogEntry[] = []) {
  const bookings: Bookings = { notes: [], hits: [] };
  const realPlugins = catalog.filter((entry) => ['logic', 'music'].includes(entry.info.name));
  const clock = createTestClock();
  const base = await startBase({
    catalog: [...realPlugins, makeRecordingSound(bookings), ...extraPlugins],
    chosen: ['logic', 'music', ...extraPlugins.map((entry) => entry.info.name)],
    clock,
    timer: clock,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    announce: () => undefined,
    notify: () => undefined,
    assets: NO_ASSETS,
    reportError: (error) => {
      throw error;
    },
  });
  openProject(base, projectText);
  const result = await runHeadless(base.runParts, { seed: 1, maxTime: MOST_SECONDS });
  return { ...result, bookings };
}

/** Only the messages music sent, for golden traces. */
export function musicMessages<Message extends { name: string }>(messages: readonly Message[]) {
  return messages.filter((message) => message.name.startsWith('music.'));
}
