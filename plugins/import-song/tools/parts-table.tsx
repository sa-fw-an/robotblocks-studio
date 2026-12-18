import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundNamesService } from '../../sound/services';
import type { SongPart } from '../song-parts';
import type { Importer } from './use-import';

type PartsProps = { api: PluginApi; importer: Importer };

function partName(api: PluginApi, part: SongPart, index: number): string {
  if (part.part.name !== '') return part.part.name;
  return api.text.find('partNumber').replace('{number}', String(index + 1));
}

function instrumentName(api: PluginApi, part: SongPart): string {
  if (part.part.isDrums) return api.text.find('drums');
  return api.services.get<SoundNamesService>('sound.names').nameOf(part.part.instrument);
}

/** Each part of the file in a row: a box to choose it, its name, its instrument, and how many notes and blocks it has. */
export function PartsTable({ api, importer }: PartsProps): ReactNode {
  if (importer.parts.length === 0) return null;
  return (
    <table className="import-table">
      <caption>{api.text.find('parts')}</caption>
      <thead>
        <tr>
          <th scope="col">{api.text.find('add')}</th>
          <th scope="col">{api.text.find('part')}</th>
          <th scope="col">{api.text.find('instrument')}</th>
          <th scope="col">{api.text.find('notes')}</th>
          <th scope="col">{api.text.find('blocks')}</th>
        </tr>
      </thead>
      <tbody>
        {importer.parts.map((part, index) => {
          const name = partName(api, part, index);
          return (
            <tr key={index}>
              <td>
                <input
                  type="checkbox"
                  checked={part.isChosen}
                  aria-label={name}
                  onChange={() => {
                    importer.toggle(index);
                  }}
                />
              </td>
              <th scope="row">{name}</th>
              <td>{instrumentName(api, part)}</td>
              <td>{part.part.notes.length}</td>
              <td>{part.blockCount}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
