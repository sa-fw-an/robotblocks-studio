import type { ReactNode } from 'react';
import type { SharedProject } from '../read-projects';
import { ProjectBlocks } from './project-blocks';
import { ProjectPicture } from './project-picture';
import { useProjectPicture } from './use-picture';
import type { Planet } from './use-planet';

type ProjectCardProps = { planet: Planet; project: SharedProject; show: () => void };

/** Who made a project, or "by someone" when nobody gave a name. */
export function makerLine(planet: Planet, maker: string): string {
  if (maker === '' || maker === 'anonymous') return planet.api.text.find('card.noMaker');
  return planet.api.text.find('card.by').replace('{maker}', maker);
}

/** One shared project in Explore's grid: its picture, title, maker and likes. The whole card is one button. */
export function ProjectCard({ planet, project, show }: ProjectCardProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`card.${key}`);
  const picture = useProjectPicture(planet.parts, project.repoName, project.hasThumbnail);
  return (
    <li>
      <button type="button" className="planet-card" onClick={show}>
        <ProjectPicture src={picture} alt={find('pictureAlt').replace('{title}', project.title)}>
          <ProjectBlocks parts={planet.parts} repoName={project.repoName} />
        </ProjectPicture>
        <span className="planet-card-body">
          <strong className="planet-card-title">{project.title}</strong>
          <span className="planet-card-meta">{makerLine(planet, project.maker)}</span>
          <span className="planet-card-meta">
            {find('likes').replace('{count}', String(project.likes))}
          </span>
        </span>
      </button>
    </li>
  );
}
