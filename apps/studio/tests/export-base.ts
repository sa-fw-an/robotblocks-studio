import { exportProject } from '@rbs/app';
import type { ExportParts } from '@rbs/app';
import type { Booking, PlainValue } from '@rbs/plugin-api';
import type { RenderedSound, SoundService } from '../../../plugins/sound/services';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';
import type { TestBase } from './test-base';

/** What the stand-in `sound.render` was asked to make. */
type OfflineRender = { bookings: readonly Booking[]; seconds: number; sampleRate: number };

/** The base with the exporters on, and what its stand-in sound plugin booked live and rendered offline. */
export type ExportBase = {
  base: TestBase;
  liveBookings: Booking[];
  offlineRenders: OfflineRender[];
};

// Two samples a second of a quiet up-and-down wave, so a WAV file's samples can be checked by hand.
function makeTestSound(seconds: number, sampleRate: number): RenderedSound {
  const length = Math.round(seconds * sampleRate);
  const left = Float32Array.from({ length }, (_unused, index) => (index % 2 === 0 ? 0.5 : -0.5));
  return { sampleRate, channels: [left, new Float32Array(length)] };
}

// Like the real sound plugin: a headless render records each booking, live play books it (here: keeps it).
function makeBookingSound(liveBookings: Booking[], offlineRenders: OfflineRender[]) {
  return makeTestPlugin('sound', [], {
    start(api) {
      const book = (name: string, runTime: number, data: PlainValue): void => {
        if (api.engine.isRendering()) api.engine.record(name, runTime, data);
        else liveBookings.push({ name, runTime, data });
      };
      const sound: SoundService = {
        registerInstrument: () => undefined,
        listInstruments: () => [],
        listTunedInstruments: () => [],
        load: () => Promise.resolve({ failed: [] }),
        play(note) {
          book('sound.note', note.at, note);
        },
        hit(hit) {
          book('sound.hit', hit.at, hit);
        },
        setMasterVolume(volume, at) {
          book('sound.masterVolume', at, { volume });
        },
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
      api.services.provide('sound.render', {
        renderOffline(bookings: readonly Booking[], seconds: number, sampleRate: number) {
          offlineRenders.push({ bookings, seconds, sampleRate });
          return Promise.resolve(makeTestSound(seconds, sampleRate));
        },
      });
    },
  });
}

/** The real logic, music, drums, score and exporter plugins, and any more named, with a sound plugin that keeps its bookings, and a project from `projects/` open. */
export async function startExportBase(
  projectFile: string,
  morePlugins: string[] = [],
): Promise<ExportBase> {
  const liveBookings: Booking[] = [];
  const offlineRenders: OfflineRender[] = [];
  const chosen = [
    'logic',
    'stage',
    'turtle',
    'sound',
    'music',
    'drums',
    'score',
    'export-midi',
    'export-wav',
    ...morePlugins,
  ];
  const base = await startTestBase(chosen, [makeBookingSound(liveBookings, offlineRenders)]);
  openProject(base, readTestFile(`projects/${projectFile}`));
  return { base, liveBookings, offlineRenders };
}

/** Makes one exporter's file, with nobody watching or cancelling, and gives back its bytes. */
export async function exportFile(parts: ExportParts, exporter: string) {
  const watch = { showProgress: () => undefined, signal: new AbortController().signal };
  const file = await exportProject(parts, exporter, 'Untitled', watch);
  if (file === undefined) return undefined;
  const bytes = new Uint8Array(await file.contents.arrayBuffer());
  return { fileName: file.fileName, type: file.contents.type, bytes };
}

/** Runs one exporter through the App's real Export… path, with the seed of a last run of 1. Gives back
 * `undefined` when the exporter finds nothing to save. */
export function exportOrNothing(base: TestBase, exporter: string) {
  const parts: ExportParts = {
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
  return exportFile(parts, exporter);
}

/** Like `exportOrNothing`, for a project that has something to save. */
export async function exportWith(base: TestBase, exporter: string) {
  const file = await exportOrNothing(base, exporter);
  if (file === undefined) throw new Error(`${exporter} found nothing to save`);
  return file;
}
