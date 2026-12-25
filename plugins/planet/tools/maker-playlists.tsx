import { useState } from 'react';
import type { ReactNode } from 'react';
import { listMakerPlaylists } from '../playlist-calls';
import { PlaylistCard } from './playlist-card';
import { useAsked } from './use-asked';
import type { Planet } from './use-planet';

// About one row, so the maker's projects stay in view under them.
const SHOWN_FIRST = 4;

/** The playlists of one maker, above their projects. Nothing shows when there are none, or they can't be reached:
 * the list of projects under it says what is wrong. */
export function MakerPlaylists({ planet, maker }: { planet: Planet; maker: string }): ReactNode {
  const [isAll, setAll] = useState(false);
  const { answer } = useAsked(planet, maker, () => listMakerPlaylists(planet.server, maker));
  if (answer?.isOk !== true || answer.value.length === 0) return null;
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const all = answer.value;
  const shown = isAll ? all : all.slice(0, SHOWN_FIRST);
  return (
    <section className="planet-maker-playlists">
      <h3 className="planet-search-note">{find('byMaker').replace('{maker}', () => maker)}</h3>
      <ul className="planet-grid">
        {shown.map((playlist) => (
          <PlaylistCard key={playlist.id} planet={planet} playlist={playlist} />
        ))}
      </ul>
      {shown.length < all.length && (
        <button
          type="button"
          className="planet-button"
          onClick={() => {
            setAll(true);
          }}
        >
          {find('showAll').replace('{count}', String(all.length))}
        </button>
      )}
    </section>
  );
}
