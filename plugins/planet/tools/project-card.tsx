import { useId } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { ProjectPicture, TagList } from './project-picture';
import { sayWhen } from './relative-time';

// Two tags keep a card to one calm row; the viewer shows every tag.
const CARD_TAGS = 2;

type ProjectCardProps = { api: PluginApi; project: SharedProject; show: () => void };

/** One shared project in the grid: its picture, title, one line of description, tags, remixes and age.
 * Its title is a button that opens the viewer; the whole card answers a press. */
export function ProjectCard({ api, project, show }: ProjectCardProps): ReactNode {
  const titleId = useId();
  const find = (key: string) => api.text.find(`card.${key}`);
  return (
    <li className="planet-card" aria-labelledby={titleId}>
      <ProjectPicture
        thumbnail={project.thumbnail}
        alt={find('pictureAlt').replace('{title}', project.title)}
        noPicture={find('noPicture')}
      />
      <div className="planet-card-body">
        <h3 id={titleId}>
          <button type="button" className="planet-card-open" onClick={show}>
            {project.title}
          </button>
        </h3>
        {project.description !== '' && <p className="planet-card-text">{project.description}</p>}
        <TagList tags={project.tags} label={find('tags')} most={CARD_TAGS} />
        <p className="planet-card-meta">
          <span className="planet-meta-item">
            <Icon name="loop" />
            {find('remixes').replace('{count}', String(project.remixes))}
          </span>
          <span>{sayWhen(api, project.updated)}</span>
        </p>
      </div>
    </li>
  );
}
