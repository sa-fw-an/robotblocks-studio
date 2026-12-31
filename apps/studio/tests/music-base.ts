import { runHeadless } from '@rbs/engine';
import type { CatalogEntry } from '@rbs/kernel';
import { expect } from 'vitest';
import type { HitBooking, NoteBooking, SoundService } from '../../../plugins/sound/services';
import {
  makeTestPlugin,
  openProject,
  quietSoundService,
  readTestFile,
  startTestBase,
} from './test-base';

// Ten minutes and a little more, so a 10-minute song is never cut short.
const MOST_SECONDS = 700;

/** What the fake sound service was asked to book. */
export type Bookings = { notes: NoteBooking[]; hits: HitBooking[] };

// A stand-in for the sound plugin that writes down every booking, so tests make no sound.
function makeRecordingSound(bookings: Bookings): CatalogEntry {
  const sound: SoundService = {
    ...quietSoundService,
    play: (note) => bookings.notes.push(note),
    hit: (hit) => bookings.hits.push(hit),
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
  const base = await startTestBase(
    ['logic', 'music', ...extraPlugins.map((entry) => entry.info.name)],
    [makeRecordingSound(bookings), ...extraPlugins],
  );
  openProject(base, projectText);
  const result = await runHeadless(base.runParts, { seed: 1, maxTime: MOST_SECONDS });
  expect(base.errors).toEqual([]);
  return { ...result, bookings };
}

/** Only the messages music sent, for golden traces. */
export function musicMessages<Message extends { name: string }>(messages: readonly Message[]) {
  return messages.filter((message) => message.name.startsWith('music.'));
}
