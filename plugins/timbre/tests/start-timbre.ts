import { makeBaseStandIns } from '@rbs/kernel';
import type { BlockId, Booking, EditStep, Project, ProjectBlock } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type {
  InstrumentSource,
  NoteBooking,
  PreviewStep,
  SoundService,
} from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** What the fake sound service was asked: each instrument added, each load, each note played now and each preview, with how many were stopped. */
export type SoundCalls = {
  registered: [string, InstrumentSource][];
  loaded: string[][];
  previews: Omit<NoteBooking, 'at'>[];
  tunes: (readonly PreviewStep[])[];
  stopCount: number;
  // The blocks it asked the editor to show.
  shown: BlockId[];
};

/** A sound service that only writes down what it is asked. */
function makeFakeSound(): { sound: SoundService; calls: SoundCalls } {
  const calls: SoundCalls = {
    registered: [],
    loaded: [],
    previews: [],
    tunes: [],
    stopCount: 0,
    shown: [],
  };
  const sound: SoundService = {
    registerInstrument: (name, source) => calls.registered.push([name, source]),
    listInstruments: () => [],
    listTunedInstruments: () => [],
    load: (instruments) => {
      calls.loaded.push([...instruments]);
      return Promise.resolve({ failed: [] });
    },
    play: () => undefined,
    hit: () => undefined,
    playNow: (note) => calls.previews.push(note),
    hitNow: () => undefined,
    setMasterVolume: () => undefined,
    silence: () => undefined,
    stopInstrument: () => undefined,
    holdNow: () => undefined,
    bendNow: () => undefined,
    releaseNow: () => undefined,
    // A tune keeps sounding until it is stopped.
    playPreview: (steps) => {
      calls.tunes.push(steps);
      return () => {
        calls.stopCount += 1;
      };
    },
  };
  return { sound, calls };
}

/** A project with one timbre block called `name`, holding these blocks top to bottom. */
export function timbreProject(name: string, inside: ProjectBlock[] = []): Project {
  const ids = inside.map((_block, index) => `in${index + 1}`);
  const blocks: Project['blocks'] = {
    top: { name: 'timbre.timbre', slots: { name }, ...(ids[0] ? { inside: { do: ids[0] } } : {}) },
  };
  inside.forEach((block, index) => {
    const next = ids[index + 1];
    blocks[`in${index + 1}`] = next === undefined ? block : { ...block, next };
  });
  return { ...EMPTY_PROJECT, id: 'test', stacks: [{ top: 'top', x: 0, y: 0 }], blocks };
}

/** Starts timbre with only its needs, over a project the test can swap, and records every edit step. `bookings` is what a silent run books. */
export async function startTimbre(project: Project, bookings: Booking[] = []) {
  const { sound, calls } = makeFakeSound();
  const steps: EditStep[] = [];
  const shown = { project };
  const base = makeBaseStandIns();
  base.findText = (fullKey) => fullKey;
  base.tools.showBlock = (id) => calls.shown.push(id);
  base.program = {
    read: () => shown.project,
    apply: (step) => steps.push(step),
    findSlotValues: () => [],
  };
  // The fake run sends no messages, so every plugged block gives nothing.
  base.engine = {
    ...base.engine,
    renderHeadless: () =>
      Promise.resolve({ bookings, messages: [], endReason: 'finished', endTime: 0 }),
  };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('sound', { sound }),
      makePlugin('music', { contents: { palettes: [{ name: 'tone', color: 'tone' }] } }),
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
    ],
    [info.name],
    base,
  );
  return { kernel, calls, steps, shown };
}
