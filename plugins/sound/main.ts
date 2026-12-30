import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi, RunInfo } from '@rbs/plugin-api';
import { makeNamesService } from './instrument-names';
import { instrumentSlot } from './instrument-slot';
import { BUILT_IN_INSTRUMENTS } from './instruments';
import type { SoundMixService, SoundService } from './services';
import { SoundHint } from './sound-hint';
import { soundPitchService } from './find-pitch';
import { browserVoiceDevices, makeSingingService } from './follow-voice';
import { browserMicDevices, makeMicService } from './mic';
import { makeSoundClock } from './sound-clock';
import { makeSoundRender } from './sound-render';
import { LOUDEST_VOLUME } from './loudness';
import type { SoundOutput } from './sound-output';
import { makeSoundService } from './sound-service';
import type { FullSoundService } from './sound-service';
import { showWhileLoading, startSoundStatus } from './sound-status';
import { makeToneOutput } from './tone-output';
import { soundOutputService } from './tone-capture';
import { makeSoundScope } from './tone-scope';
import { unlockOnTouch } from './unlock';

// No service gives back the sound output and its listeners, so they are kept here for `stop`.
let letGoOfSound: (() => void) | undefined;

function addBuiltInInstruments(sound: SoundService): void {
  for (const { name, source } of BUILT_IN_INSTRUMENTS) {
    sound.registerInstrument(`sound.${name}`, source);
  }
}

function makeMixService(output: SoundOutput): SoundMixService {
  return {
    moveThreads: (mixVolumeOf) => {
      output.moveMixes((thread) => mixVolumeOf(thread) / LOUDEST_VOLUME);
    },
  };
}

function findSound(api: PluginApi): FullSoundService {
  return api.services.get<FullSoundService>('sound');
}

// Every instrument the project names loads before run time 0. A headless run only
// records, and a WAV export loads its own instruments offline, so it loads nothing.
async function loadProjectInstruments(api: PluginApi, run: RunInfo): Promise<void> {
  if (run.isHeadless) return;
  const sound = findSound(api);
  // Play pressed during the Stop fade waits for the fade to end.
  await sound.untilQuiet();
  const values = api.program.findSlotValues('sound.instrument');
  const instruments = values.filter((value) => typeof value === 'string');
  const { failed } = await showWhileLoading(api, sound.load(instruments));
  // Another plugin may add its instruments after this, so a name not added yet has not failed.
  const added = sound.listInstruments();
  if (failed.some((instrument) => added.includes(instrument))) {
    api.notify('notLoaded', { kind: 'warning' });
  }
}

// By now every plugin has added its instruments. A name still missing plays a simple synth.
function tellMissing(api: PluginApi): void {
  const added = findSound(api).listInstruments();
  const missing = api.program
    .findSlotValues('sound.instrument')
    .find((name) => typeof name === 'string' && !added.includes(name));
  if (typeof missing !== 'string') return;
  api.notify('noInstrument', { kind: 'warning', values: { name: missing } });
}

export default definePlugin({
  privacy: 'sound.privacy',
  slotTypes: [instrumentSlot],
  pieces: [{ name: 'hint', space: 'status.bar', order: 450, label: 'sound.hint', view: SoundHint }],
  start(api) {
    const output = makeToneOutput((thread) =>
      api.engine.listThreads().some(({ id }) => id === thread),
    );
    api.time.provideClock(output);
    // The run's clock is the page's until the first Play, so a preview before it reads the sound clock itself.
    const time = {
      now: () => output.now(),
      toClockTime: (runTime: number) => api.time.toClockTime(runTime),
      startedAt: () => api.time.startedAt(),
      isSkipped: (runTime?: number) => api.time.isSkipped(runTime),
    };
    const sound = makeSoundService(time, api.engine, output);
    addBuiltInInstruments(sound);
    api.services.provide('sound', sound);
    api.services.provide('sound.clock', makeSoundClock(output, sound.previewParts));
    api.services.provide('sound.render', makeSoundRender(sound));
    const scope = makeSoundScope(output.threadOutputs);
    api.services.provide('sound.scope', scope);
    const mic = makeMicService(browserMicDevices, api.engine);
    api.services.provide('sound.mic', mic);
    const singing = makeSingingService(browserVoiceDevices);
    api.services.provide('sound.singing', singing);
    api.services.provide('sound.pitch', soundPitchService);
    api.services.provide('sound.names', makeNamesService(api));
    api.services.provide('sound.output', soundOutputService);
    api.services.provide('sound.mix', makeMixService(output));
    startSoundStatus(api, output);
    const stopListening = unlockOnTouch(output);
    letGoOfSound = () => {
      stopListening();
      scope.dispose();
      mic.dispose();
      singing.dispose();
      void mic.stopRecording();
      output.dispose();
    };
  },
  stop() {
    letGoOfSound?.();
    letGoOfSound = undefined;
  },
  run: {
    prepare: loadProjectInstruments,
    // A run that ends by itself never calls `stopped`, so each Play starts at full volume here.
    reset(api, run) {
      if (run.isHeadless) return;
      findSound(api).setMasterVolume(LOUDEST_VOLUME, 0);
      if (run.isNextPass !== true) tellMissing(api);
    },
    stopped(api) {
      findSound(api).silence();
    },
  },
});
