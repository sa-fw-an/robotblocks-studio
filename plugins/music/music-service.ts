import { makeFraction } from '@rbs/plugin-api';
import type { BlockCtx, PluginApi } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { MusicThreadMemory } from './memory';
import type { Tuning } from './pitch-hertz';
import { FIRST_PITCH } from './pitch-names';
import { customNumberOfHertz, customStepsPerOctave, pitchNumberOf } from './pitch-numbers';
import { addToNote, emptyNote } from './play-note';
import { playerForService, settingsOfApi } from './player';
import { runMouthWith } from './run-mouth-with';
import { isThreadSilent, threadMixVolume } from './stack-sound';
import type { MusicService, PlayedSoFar } from './services';
import { tuningOf } from './thread-state';

// The pitches inside go into a note that never plays, as in `define-mode`; adding one maps it instead.
const mapPitchesToDrum: MusicService['mapPitchesToDrum'] = function* (ctx, drum) {
  const thread = ctx.memory(musicMemory);
  const outer = { building: thread.building, mappingDrum: thread.mappingDrum };
  thread.building = emptyNote(makeFraction(0, 1), ctx.block);
  thread.mappingDrum = drum;
  const signal = yield* ctx.runMouth('do');
  thread.building = outer.building;
  thread.mappingDrum = outer.mappingDrum;
  return signal;
};

// A custom temperament's steps have no names, so its last step is read from the hertz it sounded at.
function lastPitchNumber(
  other: MusicThreadMemory,
  reader: MusicThreadMemory,
  tuning: Tuning,
): number {
  if (customStepsPerOctave(tuning) !== undefined && other.lastHz !== null) {
    return customNumberOfHertz(other.lastHz, reader, tuning);
  }
  return pitchNumberOf(other.lastPitch ?? FIRST_PITCH, reader, tuning);
}

function playedSoFar(
  api: PluginApi,
  ctx: BlockCtx,
  other: MusicThreadMemory | undefined,
): PlayedSoFar | undefined {
  if (other === undefined) return undefined;
  const tuning = tuningOf(settingsOfApi(api), other);
  return {
    pitchNumber: lastPitchNumber(other, ctx.memory(musicMemory), tuning),
    wholeNotesPlayed: other.wholeNotesPlayed,
    noteValue: other.building?.beforeSwing ?? other.lastNoteValue ?? 0,
  };
}

/** Makes the `music` service. Each call acts on the calling block's thread, through that block's ctx. */
export function makeMusicService(api: PluginApi): MusicService {
  return {
    *playDrum(ctx, drum) {
      yield* addToNote(playerForService(api, ctx), (note) => {
        note.drums.push({ drum, block: ctx.block });
      });
    },
    setDrumForPitches(ctx, drum) {
      const thread = ctx.memory(musicMemory);
      const replaced = thread.drumForPitches ?? undefined;
      thread.drumForPitches = drum ?? null;
      return replaced;
    },
    mapPitchesToDrum,
    setDrumVolume(ctx, drum, volume) {
      ctx.memory(musicMemory).drumVolumes[drum] = volume;
    },
    *playWithPartials(ctx) {
      return yield* runMouthWith(ctx, 'partials', []);
    },
    addPartial(ctx, weight) {
      const thread = ctx.memory(musicMemory);
      if (thread.partials !== null) thread.partials = [...thread.partials, weight];
    },
    isSilent: isThreadSilent,
    mixVolume: threadMixVolume,
    readPlayed(ctx, thread) {
      return playedSoFar(api, ctx, ctx.memoryOf(thread, musicMemory));
    },
    readPlayedByStack(ctx, stack) {
      return playedSoFar(api, ctx, ctx.sharedMemory(musicMemory).playedByStack[stack]);
    },
  };
}
