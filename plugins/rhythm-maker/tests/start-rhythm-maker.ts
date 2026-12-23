import { makeBaseStandIns } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, Project } from '@rbs/plugin-api';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type { HitBooking, PreviewStep, SoundService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { makeProject } from './projects';

/** Everything the plugin asked of its stand-ins, so tests can check it. */
type Asked = { applied: EditStep[]; hits: Omit<HitBooking, 'at'>[]; previews: Preview[] };

/** A preview the plugin booked, like the click to tap against. The test tells it which step sounds. */
type Preview = {
  steps: readonly PreviewStep[];
  showStep: (step: number | undefined) => void;
  isStopped: boolean;
};

function findEnglish(fullKey: string): string {
  let found: PlainValue = { 'rhythm-maker': english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

function notInThisFake(): never {
  throw new Error('The Rhythm Maker should not need this');
}

function makeFakeSound(asked: Asked): SoundService {
  return {
    hitNow: (hit) => asked.hits.push(hit),
    listInstruments: notInThisFake,
    playNow: notInThisFake,
    registerInstrument: notInThisFake,
    listTunedInstruments: notInThisFake,
    load: notInThisFake,
    play: notInThisFake,
    hit: notInThisFake,
    setMasterVolume: notInThisFake,
    silence: notInThisFake,
    stopInstrument: notInThisFake,
    holdNow: notInThisFake,
    bendNow: notInThisFake,
    releaseNow: notInThisFake,
    playPreview: (steps, showStep) => {
      const preview: Preview = { steps, showStep, isStopped: false };
      asked.previews.push(preview);
      return () => {
        preview.isStopped = true;
      };
    },
  };
}

// Music's stand-in gives only the project tempo, which the preview plays at.
function musicAt(bpm: number): CatalogEntry {
  return makeServicePlugin('music', { 'music.tempo': { projectTempo: () => bpm } });
}

/** Starts the Rhythm Maker with stand-ins for its needs, a project that only changes by `apply`, and a fake sound. */
export async function startRhythmMaker(project: Project = makeProject(), bpm = 90) {
  const asked: Asked = { applied: [], hits: [], previews: [] };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = {
    read: () => project,
    apply: (step) => asked.applied.push(step),
    findSlotValues: notInThisFake,
  };
  const sound = makeFakeSound(asked);
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools', {
        contents: {
          palettes: [{ name: 'tools', color: 'tools' }],
          colors: { tools: 'green' },
        },
      }),
      makeServicePlugin('sound', { sound }),
      musicAt(bpm),
      makePlugin('drums'),
      makePlugin('logic'),
    ],
    [info.name],
    base,
  );
  return { kernel, api: kernel.apiFor(info.name), asked };
}
