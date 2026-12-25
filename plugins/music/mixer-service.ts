import type { BlockId, PluginApi, ProgramApi, ThreadId, ThreadStartCtx } from '@rbs/plugin-api';
import type { SoundMixService } from '../sound/services';
import musicMemory from './memory';
import type { MusicSharedMemory } from './memory';
import { FULL_MIX_VOLUME, makeMixStep, mixVolumeOf, savedMixVolume } from './mix-volumes';
import type { MixSlider } from './mix-volumes';
import type { MixedStack, MusicMixerService } from './services';
import { findSoundingStarts } from './sounding-starts';
import type { SoundingStart } from './sounding-starts';
import { isStackMuted, isStackSilent, isStackSoloed, makeToggleStep } from './stack-sound';

/** The program that plays, for the sliders to reach: its project, music's shared memory and each thread's home stack. */
type LiveRun = {
  program: ProgramApi;
  shared: MusicSharedMemory;
  homes: Map<ThreadId, BlockId>;
};

/** The `music.mixer` service, and how the plugin tells it which threads play. */
export type MusicMixer = MusicMixerService & { threadStarted(ctx: ThreadStartCtx): void };

// The same rule Mute follows: an on-every-beat helper plays for its owner's stack.
function stackOfThread({ shared, homes }: LiveRun, thread: ThreadId): BlockId | undefined {
  return shared.beatHelperOwners[String(thread)]?.home ?? homes.get(thread);
}

function moveThreads(api: PluginApi, run: LiveRun): void {
  const project = run.program.read();
  api.services.get<SoundMixService>('sound.mix').moveThreads((thread) => {
    const stack = stackOfThread(run, thread);
    if (stack === undefined) return FULL_MIX_VOLUME;
    return mixVolumeOf(project, stack, run.shared.draggedSlider);
  });
}

function mixedStack(api: PluginApi, { stack, place }: SoundingStart): MixedStack {
  const project = api.program.read();
  const name = project.blocks[stack]?.slots?.name;
  return {
    stack,
    place,
    name: typeof name === 'string' ? name.trim() : '',
    volume: savedMixVolume(project, stack),
    isMuted: isStackMuted(project, stack),
    isSoloed: isStackSoloed(project, stack),
    isSilent: isStackSilent(project, stack),
  };
}

// Follows each live run, so a moved slider is heard while a note sounds.
function followRuns(api: PluginApi) {
  let run: LiveRun | undefined;
  api.messages.on('program.changed', () => {
    if (run !== undefined) moveThreads(api, run);
  });
  return {
    threadStarted: (ctx: ThreadStartCtx): void => {
      // An export's threads count from 1 too, and must not be taken for the ones that play.
      if (api.engine.isRendering()) return;
      const shared = ctx.sharedMemory(musicMemory);
      // Each Play makes the shared memory fresh, so another one means a new run.
      if (run?.shared !== shared) run = { program: ctx.program, shared, homes: new Map() };
      run.homes.set(ctx.thread.id, ctx.thread.home);
    },
    drag: (slider: MixSlider | null): void => {
      if (run === undefined) return;
      run.shared.draggedSlider = slider;
      moveThreads(api, run);
    },
    stackOf: (thread: ThreadId) => (run === undefined ? undefined : stackOfThread(run, thread)),
  };
}

/** Makes the `music.mixer` service. */
export function makeMixerService(api: PluginApi): MusicMixer {
  const { threadStarted, drag, stackOf } = followRuns(api);
  const toggle = (stack: BlockId, choice: 'muted' | 'soloed'): void => {
    api.program.apply(makeToggleStep(api.program.read(), stack, choice));
  };
  return {
    threadStarted,
    stackOf,
    listStacks: () => findSoundingStarts(api).map((start) => mixedStack(api, start)),
    songVolume: () => savedMixVolume(api.program.read(), null),
    dragVolume(stack, volume) {
      drag({ stack, volume });
    },
    saveVolume(stack, volume) {
      const project = api.program.read();
      // Someone else in a live room may have deleted the stack while its slider moved.
      const isGone = stack !== null && project.blocks[stack] === undefined;
      if (!isGone) api.program.apply(makeMixStep(project, { stack, volume }));
      drag(null);
    },
    cancelDrag() {
      drag(null);
    },
    toggleMute(stack) {
      toggle(stack, 'muted');
    },
    toggleSolo(stack) {
      toggle(stack, 'soloed');
    },
  };
}
