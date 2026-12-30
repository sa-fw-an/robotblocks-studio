import type { ReactNode } from 'react';
import type { PlaylistSummary } from '../read-playlists';
import { ProjectBlocks } from './project-blocks';
import { ProjectPicture } from './project-picture';
import { StandInPicture } from './stand-in-picture';
import { useProjectPicture } from './use-picture';
import type { Planet } from './use-planet';

type CoverProps = { planet: Planet; repoName: string; hasThumbnail: boolean };

/** The picture of a project beside its title, so it needs no words of its own. */
export function QuietPicture({ planet, repoName, hasThumbnail }: CoverProps): ReactNode {
  const picture = useProjectPicture(planet.parts, repoName, hasThumbnail);
  return (
    <ProjectPicture src={picture}>
      <ProjectBlocks parts={planet.parts} repoName={repoName} />
    </ProjectPicture>
  );
}

type PlaylistCardProps = { planet: Planet; playlist: PlaylistSummary };

/** One playlist in a grid: the picture of its first project or a stand-in, its name and how many projects it has. */
export function PlaylistCard({ planet, playlist }: PlaylistCardProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const { cover, name, projectCount, isHidden } = playlist;
  return (
    <li>
      <button
        type="button"
        className="planet-card"
        onClick={() => {
          planet.hush();
          planet.state.showPlaylist(playlist.id);
        }}
      >
        {cover === null ? (
          <StandInPicture id={playlist.id} />
        ) : (
          <QuietPicture planet={planet} {...cover} />
        )}
        <span className="planet-card-body">
          <strong className="planet-card-title" dir="auto">
            {name}
          </strong>
          <span className="planet-card-meta">
            {find('count').replace('{count}', String(projectCount))}
          </span>
          {isHidden && <span className="planet-badge is-waiting">{find('hidden')}</span>}
        </span>
      </button>
    </li>
  );
}
