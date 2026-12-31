import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { GridRow } from './grid';
import { spelledPitchWords } from './pitches';

/** The words a row shows, like `sol 4`, `440 Hz`, `snare drum` or `forward 100`. */
export function rowWords(api: PluginApi, row: GridRow): string {
  if (row.kind === 'pitch') {
    const pitches = api.services.get<MusicPitchesService>('music.pitches');
    return spelledPitchWords(pitches, api.services.get<MusicKeyService>('music.key'))(row.pitch);
  }
  if (row.kind === 'hertz') return api.text.find('tool.hertz').replace('{hz}', String(row.hertz));
  if (row.kind === 'drum') {
    const names = api.services.find<DrumsNamesService>('drums.names');
    return names?.nameOf(`drums.${row.drum}`) ?? row.drum;
  }
  const drawing = api.text.find(`tool.drawings.${row.command}`);
  return [drawing, ...Object.values(row.values)].join(' ');
}
