import { definePlugin } from '@rbs/plugin-api';
import type { NoteBooking, SoundService } from '../../../plugins/sound/services';
import { makeEnglishFindText } from '../src/player/player-words';
import { exportWith } from './export-base';
import {
  makeTestPlugin,
  openProject,
  quietSoundService,
  readTestFile,
  startTestBase,
} from './test-base';

// A sound plugin that records each sound in a render, as the real one does, but needs no audio.
const recordingSound = definePlugin({
  start(api) {
    const record = (name: string, at: number, data: NoteBooking | object) => {
      if (api.engine.isRendering()) api.engine.record(name, at, { ...data });
    };
    const sound: SoundService = {
      ...quietSoundService,
      play: (note) => {
        record('sound.note', note.at, note);
      },
      hit: (hit) => {
        record('sound.hit', hit.at, hit);
      },
    };
    api.services.provide('sound', sound);
  },
});

const SHEET_MUSIC_PLUGINS = ['logic', 'music', 'drums', 'score'];

/** Exports a project file from `projects/` with one exporter, by full name, and gives back the text and the words of each notification sent. */
export async function exportSheetMusicNoticed(
  projectFile: string,
  exporter: string,
): Promise<{ text: string; notified: string[] }> {
  const sound = makeTestPlugin('sound', [], recordingSound);
  const exporterPlugin = exporter.split('.')[0] ?? exporter;
  const base = await startTestBase([...SHEET_MUSIC_PLUGINS, exporterPlugin], [sound]);
  // Drum names in the files are words, so the exports are made in English, the app's first language.
  base.setWords(makeEnglishFindText());
  openProject(base, readTestFile(`projects/${projectFile}`));
  const file = await exportWith(base, exporter);
  return { text: new TextDecoder().decode(file.bytes), notified: base.notified };
}

/** Exports a project file from `projects/` with one exporter, by full name, and gives back the text. */
export async function exportSheetMusic(projectFile: string, exporter: string): Promise<string> {
  return (await exportSheetMusicNoticed(projectFile, exporter)).text;
}
