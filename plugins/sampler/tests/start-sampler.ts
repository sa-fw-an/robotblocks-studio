import { makeBaseStandIns } from '@rbs/kernel';
import type {
  BlockId,
  AddedFile,
  EditStep,
  Project,
  ProjectAsset,
  ProjectBlock,
} from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import type {
  InstrumentSource,
  NoteBooking,
  RecordedClip,
  SoundMicService,
  SoundPitchService,
  SoundService,
} from '../../sound/services';
import { vi } from 'vitest';
import contents from '../main';
import info from '../plugin';

/** A sound file the project holds, as `api.assets.store` would give it back. */
export const VOICE_FILE: ProjectAsset = {
  id: 'a1',
  name: 'voice.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'hash-voice',
  file: 'assets/hash-voice.wav',
};

/** The clip the fake microphone records. */
export const RECORDED_CLIP: RecordedClip = { bytes: new Uint8Array([5, 6, 7]), type: 'audio/webm' };

/** The pitch the fake pitch finder hears in every file: A4 sung 20 cents sharp. */
const HEARD_HZ = 440 * 2 ** (20 / 1200);

const FAKE_PITCH: SoundPitchService = { findPitch: () => Promise.resolve(HEARD_HZ) };

/** What the fake base, sound service and microphone were asked. */
type Calls = {
  mic: string[];
  registered: [string, InstrumentSource][];
  loaded: string[][];
  previews: Omit<NoteBooking, 'at'>[];
  stored: AddedFile[];
  steps: EditStep[];
  // The blocks it asked the editor to show.
  shown: BlockId[];
};

function makeFakeSound(calls: Calls): SoundService {
  return {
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
    playPreview: () => () => undefined,
  };
}

// A microphone that says yes, or no when `isMicRefused`, and records RECORDED_CLIP.
function makeFakeMic(calls: Calls, isMicRefused: boolean): SoundMicService {
  return {
    open: () => {
      calls.mic.push('open');
      return Promise.resolve(!isMicRefused);
    },
    // The fake hears la 4, a little sharp.
    read: () => ({ loudness: 50, hz: 442 }),
    close: () => {
      calls.mic.push('close');
    },
    startRecording: () => {
      calls.mic.push('start');
      return Promise.resolve(!isMicRefused);
    },
    stopRecording: () => {
      calls.mic.push('stop');
      return Promise.resolve(isMicRefused ? undefined : RECORDED_CLIP);
    },
  };
}

/** A project with one sampler block holding these blocks, and the voice file among its assets. */
export function samplerProject(inside: ProjectBlock[] = []): Project {
  const blocks: Project['blocks'] = { top: { name: 'sampler.sampler' } };
  inside.forEach((block, index) => {
    const id = `in${index + 1}`;
    const next = index + 1 < inside.length ? { next: `in${index + 2}` } : {};
    blocks[id] = { ...block, ...next };
  });
  if (inside.length > 0) blocks.top = { name: 'sampler.sampler', inside: { do: 'in1' } };
  return {
    ...EMPTY_PROJECT,
    id: 'test',
    assets: [VOICE_FILE],
    stacks: [{ top: 'top', x: 0, y: 0 }],
    blocks,
  };
}

// This page has no audio decoder, so every file decodes as one short loud-then-quiet sound.
class FakeDecoder {
  decodeAudioData(): Promise<{ getChannelData: () => Float32Array }> {
    return Promise.resolve({ getChannelData: () => new Float32Array([0.9, -0.5, 0.1, 0]) });
  }
}
vi.stubGlobal('OfflineAudioContext', FakeDecoder);

/** Starts sampler with only its needs, over a project the test can swap. Stored files come back as the voice file. */
export async function startSampler(project: Project, isMicRefused = false) {
  const calls: Calls = {
    mic: [],
    registered: [],
    loaded: [],
    previews: [],
    stored: [],
    steps: [],
    shown: [],
  };
  const sound = makeFakeSound(calls);
  const mic = makeFakeMic(calls, isMicRefused);
  const shown = { project };
  const base = makeBaseStandIns();
  base.findText = (fullKey) => fullKey;
  base.tools.showBlock = (id) => calls.shown.push(id);
  base.program = {
    read: () => shown.project,
    apply: (step) => calls.steps.push(step),
    findSlotValues: () => [],
  };
  base.assets = {
    store: (file) => {
      calls.stored.push(file);
      return Promise.resolve(VOICE_FILE);
    },
    read: () => Promise.resolve(new Uint8Array([1, 2, 3, 4])),
  };
  const kernel = await startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makeServicePlugin('sound', { sound, 'sound.mic': mic, 'sound.pitch': FAKE_PITCH }),
      makePlugin('music', { contents: { palettes: [{ name: 'tone', color: 'tone' }] } }),
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
    ],
    [info.name],
    base,
  );
  return { kernel, calls, shown };
}
