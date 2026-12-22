import { exportProject } from '@rbs/app';
import { definePlugin } from '@rbs/plugin-api';
import type { NoteBooking, SoundService } from '../../../plugins/sound/services';
import { makeEnglishFindText } from '../src/player/player-words';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';

// A sound plugin that records each sound in a render, as the real one does, but needs no audio.
const recordingSound = definePlugin({
  start(api) {
    const record = (name: string, at: number, data: NoteBooking | object) => {
      if (api.engine.isRendering()) api.engine.record(name, at, { ...data });
    };
    const sound: SoundService = {
      registerInstrument: () => undefined,
      listInstruments: () => [],
      listTunedInstruments: () => [],
      load: () => Promise.resolve({ failed: [] }),
      play: (note) => {
        record('sound.note', note.at, note);
      },
      hit: (hit) => {
        record('sound.hit', hit.at, hit);
      },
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
  const file = await exportProject(
    {
      kernel: base.kernel,
      readProject: () => base.program.read(),
      lastSeed: () => 1,
      whileExporting: (work) => {
        base.engine.stop();
        return work();
      },
      blocksPicture: () => '',
      playerPage: () => Promise.resolve(''),
    },
    exporter,
    'Untitled',
  );
  if (file === undefined) throw new Error(`${exporter} saved nothing`);
  return { text: new TextDecoder().decode(file.bytes), notified: base.notified };
}

/** Exports a project file from `projects/` with one exporter, by full name, and gives back the text. */
export async function exportSheetMusic(projectFile: string, exporter: string): Promise<string> {
  return (await exportSheetMusicNoticed(projectFile, exporter)).text;
}
