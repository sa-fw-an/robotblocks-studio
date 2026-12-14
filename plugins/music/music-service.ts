import { makeFraction } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import musicMemory from './memory';
import { FIRST_PITCH } from './pitch-names';
import { pitchNumberOf } from './pitch-numbers';
import { semitoneOf } from './pitch-hertz';
import { addToNote, emptyNote } from './play-note';
import { playerForService } from './player';
import { isThreadSilent } from './stack-sound';
import type { MusicService } from './services';
import { tuningOf } from './thread-state';

// The pitches inside are collected into a note that never plays, as `define-mode` collects them.
function mapPitchesToDrum(api: PluginApi): MusicService['mapPitchesToDrum'] {
  return function* (ctx, drum) {
    const thread = ctx.memory(musicMemory);
    const outer = thread.building;
    const collected = emptyNote(makeFraction(0, 1), ctx.block);
    thread.building = collected;
    const signal = yield* ctx.runMouth('do');
    thread.building = outer;
    const tuning = tuningOf(api.settings, thread);
    for (const pitch of collected.namedPitches) {
      const semitone = semitoneOf(pitch, tuning);
      if (semitone !== undefined) thread.drumOfPitch[String(semitone)] = drum;
    }
    return signal;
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
    mapPitchesToDrum: mapPitchesToDrum(api),
    setDrumVolume(ctx, drum, volume) {
      ctx.memory(musicMemory).drumVolumes[drum] = volume;
    },
    isSilent: isThreadSilent,
    readPlayed(ctx, thread) {
      const other = ctx.memoryOf(thread, musicMemory);
      if (other === undefined) return undefined;
      const tuning = tuningOf(api.settings, other);
      return {
        pitchNumber: pitchNumberOf(other.lastPitch ?? FIRST_PITCH, ctx.memory(musicMemory), tuning),
        wholeNotesPlayed: other.wholeNotesPlayed,
        noteValue: other.building?.beforeSwing ?? other.lastNoteValue ?? 0,
      };
    },
  };
}
