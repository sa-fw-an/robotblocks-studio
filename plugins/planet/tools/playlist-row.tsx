import type { ReactNode } from 'react';
import { Dropdown, IconButton } from '@rbs/plugin-api';
import type { Playlist } from '../read-playlists';
import type { SharedProject } from '../read-projects';
import { QuietPicture } from './playlist-card';
import { makerLine } from './project-card';
import type { Planet } from './use-planet';
import { moveTo } from './use-playlist';
import type { ChangeList } from './use-playlist';

type RowProps = {
  planet: Planet;
  project: SharedProject;
  // Its place in the list, counted from 0, and how many there are.
  place: number;
  count: number;
  show: () => void;
};
type MovesProps = Omit<RowProps, 'show'> & { change: ChangeList };

// What the row's buttons do. Each says how it went, for someone who can't see the row move.
function makeMoves({ planet, project, change }: MovesProps) {
  const { repoName, title } = project;
  const placeIn = (now: Playlist) => now.projects.findIndex((each) => each.repoName === repoName);
  const sayRemoved = () => {
    planet.api.announce('playlists.removed', 'polite', { title });
  };
  const sayPlace = (now: Playlist) => {
    // Another tab may have taken it out meanwhile.
    if (placeIn(now) === -1) {
      sayRemoved();
      return;
    }
    const values = {
      title,
      place: String(placeIn(now) + 1),
      count: String(now.projects.length),
    };
    planet.api.announce('playlists.moved', 'polite', values);
  };
  return {
    moveToPlace: (place: number) => {
      change((now) => moveTo(now, repoName, place), sayPlace);
    },
    // Counted from where it is by then, so three quick presses move it three places.
    moveBy: (steps: number) => {
      change((now) => moveTo(now, repoName, placeIn(now) + steps), sayPlace);
    },
    remove: () => {
      change(() => ({ kind: 'remove', repoName }), sayRemoved);
    },
  };
}

// The moves of one project: straight to a place, for a long list, one up, one down, or out of the playlist.
function RowMoves(props: MovesProps): ReactNode {
  const { planet, project, place, count } = props;
  const { moveToPlace, moveBy, remove } = makeMoves(props);
  const label = (key: string) =>
    planet.api.text.find(`playlists.${key}`).replace('{title}', () => project.title);
  const places = Array.from({ length: count }, (_place, index) => String(index + 1));
  return (
    <div className="planet-row-moves">
      <Dropdown
        label={label('placeOf')}
        options={places.map((words) => ({ value: words, label: words }))}
        value={String(place + 1)}
        onChange={(chosen) => {
          moveToPlace(Number(chosen) - 1);
        }}
      />
      <IconButton
        icon="rollUp"
        label={label('moveUp')}
        isDisabled={place === 0}
        onClick={() => {
          moveBy(-1);
        }}
      />
      <IconButton
        icon="rollDown"
        label={label('moveDown')}
        isDisabled={place === count - 1}
        onClick={() => {
          moveBy(1);
        }}
      />
      <IconButton icon="close" label={label('remove')} onClick={remove} />
    </div>
  );
}

/** One project in a playlist: its number, picture, title and maker, which open it, and its moves while `change` is
 * given. */
export function PlaylistRow({
  change,
  ...row
}: RowProps & { change: ChangeList | undefined }): ReactNode {
  const { planet, project, place, show } = row;
  return (
    <li className="planet-row">
      <button type="button" className="planet-row-open" onClick={show}>
        <span className="planet-row-number">{place + 1}</span>
        <QuietPicture
          planet={planet}
          repoName={project.repoName}
          hasThumbnail={project.hasThumbnail}
        />
        <span className="planet-row-words">
          <strong>{project.title}</strong>
          <span className="planet-card-meta">{makerLine(planet, project.maker)}</span>
        </span>
      </button>
      {change !== undefined && <RowMoves {...row} change={change} />}
    </li>
  );
}
