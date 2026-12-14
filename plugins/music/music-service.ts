import type { PluginApi } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { MusicThreadMemory } from './memory';
import type { Tuning } from './pitch-hertz';
import { FIRST_PITCH } from './pitch-names';
import { customNumberOfHertz, customStepsPerOctave, pitchNumberOf } from './pitch-numbers';
import { addToNote } from './play-note';
import { playerForService } from './player';
import { isThreadSilent } from './stack-sound';
import type { MusicService } from './services';
import { tuningOf } from './thread-state';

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
    setDrumVolume(ctx, drum, volume) {
      ctx.memory(musicMemory).drumVolumes[drum] = volume;
    },
    isSilent: isThreadSilent,
    readPlayed(ctx, thread) {
      const other = ctx.memoryOf(thread, musicMemory);
      if (other === undefined) return undefined;
      const tuning = tuningOf(api.settings, other);
      return {
        pitchNumber: lastPitchNumber(other, ctx.memory(musicMemory), tuning),
        wholeNotesPlayed: other.wholeNotesPlayed,
        noteValue: other.building?.beforeSwing ?? other.lastNoteValue ?? 0,
      };
    },
  };
}
