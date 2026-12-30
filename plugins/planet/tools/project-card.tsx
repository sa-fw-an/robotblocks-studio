import type { ReactNode } from 'react';
import type { SharedProject } from '../read-projects';
import { ProjectBlocks } from './project-blocks';
import { ProjectPicture } from './project-picture';
import { useProjectPicture } from './use-picture';
import type { Planet } from './use-planet';

type ShowMaker = (username: string) => void;
type ProjectCardProps = {
  planet: Planet;
  project: SharedProject;
  show: () => void;
  showMaker: ShowMaker;
};

/** Who made a project, or "by someone" when nobody gave a name. */
export function makerLine(planet: Planet, maker: string): string {
  if (maker === '' || maker === 'anonymous') return planet.api.text.find('card.noMaker');
  return planet.api.text.find('card.by').replace('{maker}', () => maker);
}

type MakerLineProps = {
  planet: Planet;
  project: Pick<SharedProject, 'maker' | 'hasMakerPage'>;
  showMaker: ShowMaker;
};

/** Who made a project. With an account, it is a button that shows their projects. */
export function MakerLine({ planet, project, showMaker }: MakerLineProps) {
  const { maker, hasMakerPage } = project;
  const words = makerLine(planet, maker);
  if (!hasMakerPage) return <span>{words}</span>;
  return (
    <button
      type="button"
      className="planet-link"
      aria-label={planet.api.text.find('find.byMaker').replace('{maker}', () => maker)}
      onClick={() => {
        showMaker(maker);
      }}
    >
      {words}
    </button>
  );
}

/** One shared project in Explore's grid: its picture, title, maker and likes. Pressing it anywhere but on its maker
 * opens it. */
export function ProjectCard({ planet, project, show, showMaker }: ProjectCardProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`card.${key}`);
  const picture = useProjectPicture(planet.parts, project.repoName, project.hasThumbnail);
  return (
    <li className="planet-card is-shared">
      <button type="button" className="planet-card-open" onClick={show}>
        <ProjectPicture
          src={picture}
          alt={find('pictureAlt').replace('{title}', () => project.title)}
        >
          <ProjectBlocks parts={planet.parts} repoName={project.repoName} />
        </ProjectPicture>
        <span className="planet-card-body">
          <strong className="planet-card-title" dir="auto">
            {project.title}
          </strong>
        </span>
      </button>
      <span className="planet-card-foot planet-card-meta">
        <MakerLine planet={planet} project={project} showMaker={showMaker} />
        <span>{find('likes').replace('{count}', String(project.likes))}</span>
      </span>
    </li>
  );
}
