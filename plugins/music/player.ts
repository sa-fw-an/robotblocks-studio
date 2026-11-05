import type { BlockCtx, PlainValue, PluginApi, SettingsApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { NoteHearers } from './note-hearers';

/** Reading music's settings. A block only reads them, so changing is left out. */
export type SettingsReader = Pick<SettingsApi, 'read'>;

/** What playing music needs: the block's ctx for its thread, and music's own settings, sound, messages and note hearers. */
export type Player = {
  ctx: BlockCtx;
  settings: SettingsReader;
  sound: SoundService;
  send(name: string, data: PlainValue): void;
  hearers: NoteHearers;
};

/** Music's settings, read through one of music's own blocks. */
export function settingsOf(ctx: BlockCtx): SettingsReader {
  return { read: (setting) => ctx.setting(setting) };
}

/** A player for one of music's own blocks. */
export function playerForBlock(ctx: BlockCtx): Player {
  return {
    ctx,
    settings: settingsOf(ctx),
    sound: ctx.service<SoundService>('sound'),
    send: (name, data) => {
      ctx.send(name, data);
    },
    hearers: ctx.service<NoteHearers>('music.notes'),
  };
}

// Another plugin's ctx reads that plugin's settings and may not send music's messages, so music's api does (03 §7).
/** A player for another plugin's block that plays through the `music` service. */
export function playerForService(api: PluginApi, ctx: BlockCtx): Player {
  return {
    ctx,
    settings: api.settings,
    sound: api.services.get<SoundService>('sound'),
    send: (name, data) => {
      ctx.sendFrom(api, name, data);
    },
    hearers: api.services.get<NoteHearers>('music.notes'),
  };
}
