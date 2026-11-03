import type { ReactNode } from 'react';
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
  return (
    <label className="rbs-tool-row">
      {api.text.find('tune')}
      <select
        value={importer.songIndex}
        onChange={(event) => {
          importer.chooseSong(Number(event.target.value));
        }}
      >
        {importer.songs.map((song, index) => (
          <option key={index} value={index}>
            {tuneName(api, song, index)}
          </option>
        ))}
      </select>
    </label>
  );
}
