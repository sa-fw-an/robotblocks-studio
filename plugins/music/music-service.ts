import type { PluginApi } from '@rbs/plugin-api';
import musicMemory from './memory';
import { addToNote } from './play-note';
import { playerForService } from './player';
import type { MusicService } from './services';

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
  };
}
