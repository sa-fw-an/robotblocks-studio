import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { registerDesigns } from '../register-designs';

// The preview plays sol, as v3's timbre block starts with, long enough to hear the whole envelope.
const PREVIEW = { channel: 'preview', hz: 392, length: 1, volume: 80 };

/** Plays sol on the timbre's instrument now, as its blocks design it at this moment. */
export function playPreview(api: PluginApi, instrument: string): void {
  // After a plugin switch nothing has changed yet, so the instrument may not be added.
  registerDesigns(api);
  api.services.get<SoundService>('sound').playNow({ ...PREVIEW, instrument });
}
