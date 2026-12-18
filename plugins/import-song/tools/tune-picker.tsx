import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { NamedSong } from '../services';
import type { Importer } from './use-import';

type TuneProps = { api: PluginApi; importer: Importer };

function tuneName(api: PluginApi, song: NamedSong, index: number): string {
  if (song.title !== '') return song.title;
  return api.text.find('tuneNumber').replace('{number}', String(index + 1));
}

/** For a file of several tunes, like an ABC tune book: a dropdown to choose the one to import. */
export function TunePicker({ api, importer }: TuneProps): ReactNode {
  if (importer.songs.length < 2) return null;
  const label = api.text.find('tune');
  return (
    <label className="import-tune">
      {label}
      <Dropdown
        label={label}
        options={importer.songs.map((song, index) => ({
          value: String(index),
          label: tuneName(api, song, index),
        }))}
        value={String(importer.songIndex)}
        onChange={(value) => {
          importer.chooseSong(Number(value));
        }}
      />
    </label>
  );
}
