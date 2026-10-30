import type { PluginApi } from '@rbs/plugin-api';
import { printedPitch } from './letter-name';
import musicMemory from './memory';
import { semitoneOf } from './pitch-hertz';
import { FIRST_PITCH } from './pitch-names';
import { tuningForBlock } from './pitch-for-blocks';
import { readPitch } from './pitch-value';
import { addToNote } from './play-note';
import { playerForService } from './player';
import type { MusicService } from './services';
import { tuningOf } from './thread-state';

/** Makes the `music` service. Each call acts on the calling block's thread, through that block's ctx (06 §5.1). */
export function makeMusicService(api: PluginApi): MusicService {
  return {
    *playDrum(ctx, drum) {
      yield* addToNote(playerForService(api, ctx), (note) => {
        note.drums.push(drum);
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
    readPlayed(ctx, thread) {
      const other = ctx.memoryOf(thread, musicMemory);
      if (other === undefined) return undefined;
      const semitone = semitoneOf(other.lastPitch ?? FIRST_PITCH, tuningOf(api.settings, other));
      return {
        pitchNumber: (semitone ?? 0) - ctx.memory(musicMemory).pitchNumberZero,
        wholeNotesPlayed: other.wholeNotesPlayed,
        noteValue: other.building?.beforeSwing ?? other.lastNoteValue ?? 0,
      };
    },
    pitchText(ctx, value) {
      const pitch = readPitch(value);
      if (pitch === undefined || typeof pitch === 'number') return undefined;
      return printedPitch(pitch, tuningForBlock(ctx));
    },
  };
}
